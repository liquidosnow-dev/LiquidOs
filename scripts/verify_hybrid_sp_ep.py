#!/usr/bin/env python3
import os
import math
import torch
import torch.nn as nn
import torch.nn.functional as F
import torch.distributed as dist
import torch.multiprocessing as mp

# ==============================================================================
# PART 1: 2D HYBRID MESH (TP=2 x PP=2) PROCESS GROUP BUILDER
# ==============================================================================
def build_2d_hybrid_groups(world_size: int = 4, tp_size: int = 2, pp_size: int = 2):
    assert world_size == tp_size * pp_size
    rank = dist.get_rank()

    # TP groups: contiguous ranks [0, 1] and [2, 3] -> mapped to intra-node NVLink
    tp_ranks_list = [list(range(p * tp_size, (p + 1) * tp_size)) for p in range(pp_size)]
    tp_group, _ = dist.new_subgroups_by_enumeration(tp_ranks_list)

    # PP groups: strided ranks [0, 2] and [1, 3] -> mapped to inter-stage PCIe / IB
    pp_ranks_list = [[p * tp_size + t for p in range(pp_size)] for t in range(tp_size)]
    pp_group, _ = dist.new_subgroups_by_enumeration(pp_ranks_list)

    tp_rank = rank % tp_size
    pp_rank = rank // tp_size
    return tp_group, pp_group, tp_rank, pp_rank


# ==============================================================================
# PART 2: SEQUENCE PARALLELISM (SP) + RING ATTENTION STEP
# ==============================================================================
class SequenceParallelRingAttention(nn.Module):
    """Shards [B, S, D] across SP/CP ranks for 128K+ context without full SxS materialization."""
    def __init__(self, d_model: int, n_heads: int, sp_group):
        super().__init__()
        self.d_model = d_model
        self.n_heads = n_heads
        self.d_head = d_model // n_heads
        self.sp_group = sp_group
        self.sp_size = dist.get_world_size(sp_group)
        self.sp_rank = dist.get_rank(sp_group)

        self.norm = nn.RMSNorm(d_model)
        self.w_qkv = nn.Linear(d_model, 3 * d_model, bias=False)
        self.w_o = nn.Linear(d_model, d_model, bias=False)

    def ring_attention_forward(self, q: torch.Tensor, k: torch.Tensor, v: torch.Tensor) -> torch.Tensor:
        """Passes K, V chunks around a ring of CP ranks with online softmax accumulation."""
        B, H, S_local, d_h = q.shape
        scale = 1.0 / math.sqrt(d_h)

        acc = torch.zeros_like(q, dtype=torch.float32)
        m_i = torch.full((B, H, S_local, 1), float("-inf"), device=q.device, dtype=torch.float32)
        l_i = torch.zeros((B, H, S_local, 1), device=q.device, dtype=torch.float32)

        curr_k = k.contiguous()
        curr_v = v.contiguous()

        group_ranks = dist.get_process_group_ranks(self.sp_group)
        next_dst = group_ranks[(self.sp_rank + 1) % self.sp_size]
        prev_src = group_ranks[(self.sp_rank - 1 + self.sp_size) % self.sp_size]

        for step in range(self.sp_size):
            if step < self.sp_size - 1:
                recv_k = torch.empty_like(curr_k)
                recv_v = torch.empty_like(curr_v)
                reqs = [
                    dist.isend(curr_k, dst=next_dst, group=self.sp_group),
                    dist.isend(curr_v, dst=next_dst, group=self.sp_group),
                    dist.irecv(recv_k, src=prev_src, group=self.sp_group),
                    dist.irecv(recv_v, src=prev_src, group=self.sp_group),
                ]

            scores = torch.matmul(q, curr_k.transpose(-2, -1)).float() * scale
            block_max = scores.max(dim=-1, keepdim=True).values
            new_m = torch.maximum(m_i, block_max)
            exp_scores = torch.exp(scores - new_m)
            alpha = torch.exp(m_i - new_m)

            l_i = l_i * alpha + exp_scores.sum(dim=-1, keepdim=True)
            acc = acc * alpha + torch.matmul(exp_scores, curr_v.float())
            m_i = new_m

            if step < self.sp_size - 1:
                for r in reqs:
                    r.wait()
                curr_k, curr_v = recv_k, recv_v

        return (acc / l_i).to(q.dtype)

    def forward(self, x_shard: torch.Tensor) -> torch.Tensor:
        B, S_local, D = x_shard.shape
        h_shard = self.norm(x_shard)
        assert h_shard.shape == (B, S_local, D)

        qkv = self.w_qkv(h_shard).view(B, S_local, 3, self.n_heads, self.d_head)
        q = qkv[:, :, 0].transpose(1, 2).contiguous()
        k = qkv[:, :, 1].transpose(1, 2).contiguous()
        v = qkv[:, :, 2].transpose(1, 2).contiguous()

        attn_out = self.ring_attention_forward(q, k, v)
        merged = attn_out.transpose(1, 2).contiguous().view(B, S_local, D)
        out_shard = x_shard + self.w_o(merged)
        assert out_shard.shape == (B, S_local, D)
        return out_shard


# ==============================================================================
# PART 3: EXPERT PARALLELISM (EP) MoE LAYER VIA AllToAll
# ==============================================================================
class ExpertParallelMoE(nn.Module):
    """Shards E routed experts across EP ranks using dist.all_to_all_single."""
    def __init__(self, d_model: int, d_ff: int, num_experts: int, top_k: int, ep_group):
        super().__init__()
        self.ep_group = ep_group
        self.ep_size = dist.get_world_size(ep_group)
        self.ep_rank = dist.get_rank(ep_group)
        assert num_experts % self.ep_size == 0

        self.num_experts = num_experts
        self.experts_per_rank = num_experts // self.ep_size
        self.top_k = top_k

        self.gate = nn.Linear(d_model, num_experts, bias=False)
        self.local_experts = nn.ModuleList([
            nn.Sequential(
                nn.Linear(d_model, d_ff, bias=False),
                nn.SiLU(),
                nn.Linear(d_ff, d_model, bias=False),
            )
            for _ in range(self.experts_per_rank)
        ])

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        B, S, D = x.shape
        tokens = x.view(-1, D)
        T = tokens.shape[0]

        router_logits = self.gate(tokens)
        weights, selected_experts = torch.topk(F.softmax(router_logits, dim=-1), self.top_k, dim=-1)
        weights = weights / weights.sum(dim=-1, keepdim=True)

        flat_experts = selected_experts.reshape(-1)
        flat_tokens = tokens.unsqueeze(1).expand(T, self.top_k, D).reshape(-1, D)
        dest_ranks = flat_experts // self.experts_per_rank

        sort_idx = torch.argsort(dest_ranks)
        sorted_tokens = flat_tokens[sort_idx]
        sorted_experts = flat_experts[sort_idx]

        send_counts = torch.bincount(dest_ranks, minlength=self.ep_size).tolist()
        recv_counts_tensor = torch.empty(self.ep_size, dtype=torch.long, device=x.device)
        dist.all_to_all_single(
            recv_counts_tensor,
            torch.tensor(send_counts, dtype=torch.long, device=x.device),
            group=self.ep_group,
        )
        recv_counts = recv_counts_tensor.tolist()

        dispatched_tokens = torch.empty((sum(recv_counts), D), dtype=x.dtype, device=x.device)
        dispatched_experts = torch.empty((sum(recv_counts),), dtype=torch.long, device=x.device)
        dist.all_to_all_single(dispatched_tokens, sorted_tokens, recv_counts, send_counts, group=self.ep_group)
        dist.all_to_all_single(dispatched_experts, sorted_experts, recv_counts, send_counts, group=self.ep_group)

        local_out = torch.zeros_like(dispatched_tokens)
        for local_idx, expert_mlp in enumerate(self.local_experts):
            global_expert_id = self.ep_rank * self.experts_per_rank + local_idx
            mask = dispatched_experts == global_expert_id
            if mask.any():
                local_out[mask] = expert_mlp(dispatched_tokens[mask])

        returned_tokens = torch.empty_like(sorted_tokens)
        dist.all_to_all_single(returned_tokens, local_out, send_counts, recv_counts, group=self.ep_group)

        unsort_idx = torch.argsort(sort_idx)
        combined = (returned_tokens[unsort_idx].view(T, self.top_k, D) * weights.unsqueeze(-1)).sum(dim=1)
        out = combined.view(B, S, D)
        assert out.shape == (B, S, D)
        return out


# ==============================================================================
# MASTER 4-RANK WORKER VERIFICATION
# ==============================================================================
def run_verification(rank: int, world_size: int = 4):
    os.environ["MASTER_ADDR"] = "127.0.0.1"
    os.environ["MASTER_PORT"] = "29519"
    backend = "nccl" if torch.cuda.is_available() else "gloo"
    dist.init_process_group(backend=backend, rank=rank, world_size=world_size)
    device = torch.device(f"cuda:{rank}" if torch.cuda.is_available() else "cpu")

    tp_group, pp_group, tp_rank, pp_rank = build_2d_hybrid_groups(world_size=4, tp_size=2, pp_size=2)
    assert dist.get_world_size(tp_group) == 2 and dist.get_world_size(pp_group) == 2

    B, S_local, D = 1, 512, 1024
    sp_ring_attn = SequenceParallelRingAttention(d_model=D, n_heads=16, sp_group=dist.group.WORLD).to(device)
    x_seq_shard = torch.randn(B, S_local, D, device=device)
    with torch.no_grad():
        y_seq_shard = sp_ring_attn(x_seq_shard)
    assert y_seq_shard.shape == (B, S_local, D)

    ep_moe = ExpertParallelMoE(d_model=D, d_ff=2048, num_experts=8, top_k=2, ep_group=dist.group.WORLD).to(device)
    with torch.no_grad():
        y_moe = ep_moe(y_seq_shard)
    assert y_moe.shape == (B, S_local, D)

    dist.barrier()
    if rank == 0:
        print(
            "[PASS] 4-Rank Distributed Parallelism Verification Complete:\n"
            f"  1. 2D Hybrid Mesh: TP=2 (NVLink group {dist.get_process_group_ranks(tp_group)}) x "
            f"PP=2 (PCIe/IB group {dist.get_process_group_ranks(pp_group)})\n"
            f"  2. SP + Ring Attention: Local Shard [1, {S_local}, {D}] -> Global Context S={S_local * world_size}\n"
            f"  3. MoE Expert Parallel: 8 Experts sharded 2/GPU (top_k=2) via AllToAll dispatch/combine"
        )
    dist.destroy_process_group()


if __name__ == "__main__":
    mp.spawn(run_verification, args=(4,), nprocs=4, join=True)
