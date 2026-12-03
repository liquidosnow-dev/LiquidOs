# LiquidOS ONE — Additive Bridge Bundle (Tiers 02, 03 & 04)

Strictly **additive-only** synchronization bundle for Freebuff (`security/fail-closed-control-plane`).
- **Includes ONLY:** `02-ARCHITECTURE/`, `03-ALPHA-DETERMINISTIC-KERNEL/` (with `Cargo.lock` & integration tests), and `04-BETA-LIQUID-MERCURY-VAULT/` (with `Cargo.lock`, `001_init.sql`, & storage/FTS5/VDBE/encryption/provenance tests).
- **Excludes:** `server.ts`, `src/App.tsx`, `vite.config.ts`, `.gitignore`, `.env*`, `.control-plane-state/`, `an_nexus/native/an_nexus_sqlite/`, `target/`, and secrets.

Total Files Included: 25
Total Source Bytes: 237363
Domain-Separated SHA-256 Merkle Root: `218851a3c1225ecf40779c095b198811d136e5c5aa09636dd1959b809c8a9f3d`

## File Inventory & SHA-256 Manifest

| # | Path | Bytes | SHA-256 |
| ---: | :--- | ---: | :--- |
| 1 | `02-ARCHITECTURE/DEPENDENCY-GRAPH.json` | 109579 | `c75749a81487fd18b27befab0ad7256b1d7003b687b90ef934c6a9ff79fe5ab3` |
| 2 | `02-ARCHITECTURE/SYSTEM-OVERVIEW.md` | 8420 | `02a6fc62f0190bfe226d168a837a68aa637bf075cc9a45ef13fde7cdb0b27187` |
| 3 | `02-ARCHITECTURE/THREAT-MODEL.md` | 7112 | `8edf15aec056be2e593d6c13de2e4b2da88f7655f74b0145eb427a2157a5e079` |
| 4 | `03-ALPHA-DETERMINISTIC-KERNEL/Cargo.lock` | 10300 | `36505dc11310a812ae0a5c137940d365d6bb8ce1ff413e6148bd337aba8f8c35` |
| 5 | `03-ALPHA-DETERMINISTIC-KERNEL/Cargo.toml` | 542 | `2b8c7b20519f951f5550f47489ea3bd2fbafe18ac61575b4a84708595e64d356` |
| 6 | `03-ALPHA-DETERMINISTIC-KERNEL/src/audit/ledger.rs` | 5307 | `f58156961e210395cd73ba342a79c5ec109a4cad3a37caa5e864bde6889db01f` |
| 7 | `03-ALPHA-DETERMINISTIC-KERNEL/src/audit/mod.rs` | 16 | `c2e2f2b5919a211734d06a1ed5121bae1b14b8955848fba183390bd6a59d82d6` |
| 8 | `03-ALPHA-DETERMINISTIC-KERNEL/src/daemon.rs` | 7919 | `5606dcfa207ea510d747461b75210e3599e8269fc9a49ca0dd8334a0ca54d223` |
| 9 | `03-ALPHA-DETERMINISTIC-KERNEL/src/ipc/framing.rs` | 4525 | `e95aa3dd75f18e3b484628aa6554385c628f2017df80e77accf5ed741bc63fec` |
| 10 | `03-ALPHA-DETERMINISTIC-KERNEL/src/ipc/mod.rs` | 36 | `f89ce93a90f2e4426a2f2a0a627471cc2df385ab5fce1b4687463676365b0a08` |
| 11 | `03-ALPHA-DETERMINISTIC-KERNEL/src/ipc/spsc_ring.rs` | 5869 | `59eb44d1e1aa1fa43bbb5e9c44aaac7f2e739eb0fc1ee158bb4ce803aa2e7c01` |
| 12 | `03-ALPHA-DETERMINISTIC-KERNEL/src/kernel.rs` | 6161 | `a3f160303605b66ad92e484a8aa78c8f0844ed5ebb0ee5edb91a791e9d2a3d85` |
| 13 | `03-ALPHA-DETERMINISTIC-KERNEL/src/lib.rs` | 642 | `3269845a0fbabb78ccedbcea834b5970be7127acc7e6fbc9eca52951571f342f` |
| 14 | `03-ALPHA-DETERMINISTIC-KERNEL/src/security/identity.rs` | 4894 | `58e15b75d9f280942784fba8a79bed273d085aa509f575b14f9571ebd7aa191d` |
| 15 | `03-ALPHA-DETERMINISTIC-KERNEL/src/security/mod.rs` | 18 | `508f0506e962f3588fc2e213e27efb8087f5ed46e732b8e73d925ff969a45243` |
| 16 | `03-ALPHA-DETERMINISTIC-KERNEL/tests/kernel_tests.rs` | 7511 | `44b766cd763c1e5bb0e9d8b0f87ed33d678374e1703be642ea32adac5766280b` |
| 17 | `04-BETA-LIQUID-MERCURY-VAULT/Cargo.lock` | 15441 | `a71d97794afccce9d935970c46bd98087237a2909e324f8a314859a99d086a59` |
| 18 | `04-BETA-LIQUID-MERCURY-VAULT/Cargo.toml` | 667 | `b6ae3fb8fa50ba8007323cd879092c5fe2d4b03b2ef3cdb949d4a043909d14dc` |
| 19 | `04-BETA-LIQUID-MERCURY-VAULT/databases/migrations/001_init.sql` | 3337 | `33bcd2353ef9e32474ff938fdf5e9c3dc252719ca0a9fd21f41ae4546b8726e3` |
| 20 | `04-BETA-LIQUID-MERCURY-VAULT/src/encryption/mod.rs` | 5804 | `49a0104ddefb89d4bf05ae564aea371f5d0ed79e60c2f73e1a77aa99b239adbf` |
| 21 | `04-BETA-LIQUID-MERCURY-VAULT/src/indexing/mod.rs` | 6610 | `96c5852718766555ed78d615e0de455b2b526a8865e6bd62634f7c97fb77991c` |
| 22 | `04-BETA-LIQUID-MERCURY-VAULT/src/lib.rs` | 547 | `b579f747c29442122d8c83b5f12a2db46e2076c4e4482c74191168224dfffb72` |
| 23 | `04-BETA-LIQUID-MERCURY-VAULT/src/provenance/mod.rs` | 2906 | `f602e7f3e320b3a6c0e715558480203d6d6c55358b4365d01ba6c6577cbfbb44` |
| 24 | `04-BETA-LIQUID-MERCURY-VAULT/src/retrieval/mod.rs` | 6985 | `55c4dc7631d79ee387b7f50efa3b64e8712fe28b42212815857781c814058936` |
| 25 | `04-BETA-LIQUID-MERCURY-VAULT/src/storage/mod.rs` | 16215 | `0c2a93f19d4e813940952d4964116a36e1bf03d0a53b65f7c8896405abcdffb3` |

---

## File: `02-ARCHITECTURE/DEPENDENCY-GRAPH.json`

- Bytes: 109579 | SHA-256: `c75749a81487fd18b27befab0ad7256b1d7003b687b90ef934c6a9ff79fe5ab3`

````json
{
  "schemaVersion": "tier02.dependency-graph.v1",
  "epoch": 8,
  "trustBoundary": {
    "immutableCore": "an_nexus/ (+ scripts/ gates)",
    "policyEnforcementPoint": "server.ts (+ src/utils/serverControlPlane.ts, src/services/nexusBridge.ts)",
    "applicationPlane": "src/App.tsx, src/components/, src/services/, src/engine/, src/utils/"
  },
  "summary": {
    "totalNodes": 140,
    "totalEdges": 371,
    "countsByLayer": {
      "app_plane_ui_components": 58,
      "app_plane_services_and_engine": 12,
      "app_plane_utils_and_verifiers": 28,
      "policy_enforcement_point": 1,
      "immutable_substrate_core": 41
    },
    "componentToSubstrateChains": 39
  },
  "componentToSubstrateChains": [
    {
      "component": "src/App.tsx",
      "utils": [
        "src/utils/artifactPreview.ts",
        "src/utils/clientEd25519Verifier.ts",
        "src/utils/codexToolEngine.ts",
        "src/utils/ingestionControlPlane.ts",
        "src/utils/mercuryAesthetics.ts",
        "src/utils/onDeviceFs.ts",
        "src/utils/realistEcosystem.ts",
        "src/utils/sandboxEngine.ts",
        "src/utils/spatialNavigation.ts",
        "src/utils/toolExecutor.ts",
        "src/utils/versionControl.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/ArchitectureView.tsx",
      "utils": [
        "src/utils/ingestionControlPlane.ts",
        "src/utils/liquidChromeOs.ts",
        "src/utils/sovereignSubstrate.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/native/an_nexus_sqlite/src/lib.rs",
        "an_nexus/rule_s4.py",
        "an_nexus/signing.py",
        "an_nexus/vdbe_authorizer.py"
      ]
    },
    {
      "component": "src/components/ArtifactConsoleDrawer.tsx",
      "utils": [
        "src/utils/artifactPreview.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/ChatStream.tsx",
      "utils": [
        "src/utils/inspireSearchRouter.ts",
        "src/utils/toolExecutor.ts",
        "src/utils/voiceDictation.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/CodeEditor.tsx",
      "utils": [
        "src/utils/codeLinter.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/ContractHandoffTab.tsx",
      "utils": [
        "src/utils/contractRegistry.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/DeployModal.tsx",
      "utils": [
        "src/utils/clientEd25519Verifier.ts",
        "src/utils/ingestionControlPlane.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/EnterpriseMcpModal.tsx",
      "utils": [
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/annex.py",
        "an_nexus/contracts/ait_pip_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/gates.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/FileExplorerTab.tsx",
      "utils": [
        "src/utils/ingestionControlPlane.ts",
        "src/utils/onDeviceFs.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/IngressShieldModal.tsx",
      "utils": [
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/annex.py",
        "an_nexus/contracts/ait_pip_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/gates.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/InspireCommandDrawer.tsx",
      "utils": [
        "src/utils/inspireSearchRouter.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/InteractiveTerminal.tsx",
      "utils": [
        "src/utils/sandboxEngine.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/IsolatedArtifactFrame.tsx",
      "utils": [
        "src/utils/artifactPreview.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/KineticMonolithView.tsx",
      "utils": [
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/annex.py",
        "an_nexus/contracts/ait_pip_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/gates.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/ModelAllowlistModal.tsx",
      "utils": [
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/annex.py",
        "an_nexus/contracts/ait_pip_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/gates.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/OriginNexusTab.tsx",
      "utils": [
        "src/utils/originNexusGovernance.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/PlayStoreAuditView.tsx",
      "utils": [
        "src/utils/playStoreAudit.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/PreviewCanvas.tsx",
      "utils": [
        "src/utils/artifactPreview.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/PublishTab.tsx",
      "utils": [
        "src/utils/ingestionControlPlane.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/RealistSuiteModal.tsx",
      "utils": [
        "src/utils/realistEcosystem.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/SecurityModal.tsx",
      "utils": [
        "src/utils/securityCrypto.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/digests.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/SettingsModal.tsx",
      "utils": [
        "src/utils/mercuryAesthetics.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/SourceInventoryModal.tsx",
      "utils": [
        "src/utils/liquidArchitectureEngine.ts",
        "src/utils/masterSourcesCatalog.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/annex.py",
        "an_nexus/contracts/ait_pip_001.schema.json",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/gates.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/native/an_nexus_sqlite/src/lib.rs",
        "an_nexus/rule_s4.py",
        "an_nexus/signing.py",
        "an_nexus/vdbe_authorizer.py"
      ]
    },
    {
      "component": "src/components/TestTrendAnalytics.tsx",
      "utils": [
        "src/utils/testMetricsStore.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/TestingTab.tsx",
      "utils": [
        "src/utils/testMetricsStore.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/VersionControlDrawer.tsx",
      "utils": [
        "src/utils/versionControl.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/WayopenManifestDrawer.tsx",
      "utils": [
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/annex.py",
        "an_nexus/contracts/ait_pip_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/gates.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/core/CentralAI.tsx",
      "utils": [
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/core/CommandConsole.tsx",
      "utils": [
        "src/utils/sandboxEngine.ts",
        "src/utils/toolExecutor.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/core/DirectionalPanel.tsx",
      "utils": [
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/core/SpatialNavigation.tsx",
      "utils": [
        "src/utils/ingestionControlPlane.ts",
        "src/utils/realistEcosystem.ts",
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/core/SystemStatus.tsx",
      "utils": [
        "src/utils/ingestionControlPlane.ts",
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/navigation/NavigationDock.tsx",
      "utils": [
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/navigation/TransitionController.tsx",
      "utils": [
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/panels/BentoCommandMatrix.tsx",
      "utils": [
        "src/utils/ingestionControlPlane.ts",
        "src/utils/realistEcosystem.ts",
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/panels/ProjectWorkspace.tsx",
      "utils": [
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/panels/SystemTelemetry.tsx",
      "utils": [
        "src/utils/ingestionControlPlane.ts"
      ],
      "reachedSubstrateModules": [
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/digests.py",
        "an_nexus/jcs.py",
        "an_nexus/keystore.py",
        "an_nexus/signing.py"
      ]
    },
    {
      "component": "src/components/panels/ToolLibrary.tsx",
      "utils": [
        "src/utils/codexToolEngine.ts",
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": []
    },
    {
      "component": "src/components/ui/MotionLayer.tsx",
      "utils": [
        "src/utils/spatialNavigation.ts"
      ],
      "reachedSubstrateModules": []
    }
  ],
  "nodes": [
    {
      "id": "src/App.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/ArchitectureView.tsx",
        "src/components/ChatStream.tsx",
        "src/components/CodeEditor.tsx",
        "src/components/ContractHandoffTab.tsx",
        "src/components/DeployModal.tsx",
        "src/components/EnterpriseMcpModal.tsx",
        "src/components/FileExplorerTab.tsx",
        "src/components/Header.tsx",
        "src/components/IngressShieldModal.tsx",
        "src/components/InteractiveTerminal.tsx",
        "src/components/KineticMonolithView.tsx",
        "src/components/ModelAllowlistModal.tsx",
        "src/components/OriginNexusTab.tsx",
        "src/components/PWAInstallButton.tsx",
        "src/components/PlayStoreAuditView.tsx",
        "src/components/PreviewCanvas.tsx",
        "src/components/PublishTab.tsx",
        "src/components/RealistSuiteModal.tsx",
        "src/components/SandboxMetricsView.tsx",
        "src/components/ScriptsBackupsTab.tsx",
        "src/components/SecurityModal.tsx",
        "src/components/SettingsModal.tsx",
        "src/components/Sidebar.tsx",
        "src/components/SourceInventoryModal.tsx",
        "src/components/TestingTab.tsx",
        "src/components/TutorialTab.tsx",
        "src/components/VersionControlDrawer.tsx",
        "src/components/WayopenManifestDrawer.tsx",
        "src/components/core/SpatialNavigation.tsx",
        "src/components/core/SystemStatus.tsx",
        "src/components/navigation/NavigationDock.tsx",
        "src/components/ui/LiquidBackdrop.tsx",
        "src/engine/recursiveEngine.ts",
        "src/hooks/useAssistantSentiment.ts",
        "src/services/snapshotPipeline.ts",
        "src/services/templates.ts",
        "src/services/vectorStore.ts",
        "src/types/index.ts",
        "src/types/sandbox.ts",
        "src/utils/artifactPreview.ts",
        "src/utils/clientEd25519Verifier.ts",
        "src/utils/codexToolEngine.ts",
        "src/utils/ingestionControlPlane.ts",
        "src/utils/mercuryAesthetics.ts",
        "src/utils/onDeviceFs.ts",
        "src/utils/realistEcosystem.ts",
        "src/utils/sandboxEngine.ts",
        "src/utils/spatialNavigation.ts",
        "src/utils/toolExecutor.ts",
        "src/utils/versionControl.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ArchitectureView.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/index.ts",
        "src/utils/ingestionControlPlane.ts",
        "src/utils/liquidChromeOs.ts",
        "src/utils/sovereignSubstrate.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ArtifactConsoleDrawer.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/artifactPreview.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ChatStream.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/CodeBlock.tsx",
        "src/components/InspireCommandDrawer.tsx",
        "src/components/MercuryEdgeRipple.tsx",
        "src/components/MercuryFrameGlow.tsx",
        "src/components/MercurySphere.tsx",
        "src/components/MercuryTooltip.tsx",
        "src/components/ToolCallCard.tsx",
        "src/hooks/useMercuryFrameGlow.ts",
        "src/types/index.ts",
        "src/utils/inspireSearchRouter.ts",
        "src/utils/toolExecutor.ts",
        "src/utils/voiceDictation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/CoalitionHandshakeModal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/CodeBlock.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/CodeEditor.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/index.ts",
        "src/utils/codeLinter.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/CommandHUD.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/services/nexusBridge.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ContractHandoffTab.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/contractRegistry.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/DeployModal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/index.ts",
        "src/types/sandbox.ts",
        "src/utils/clientEd25519Verifier.ts",
        "src/utils/ingestionControlPlane.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/EnterpriseMcpModal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/architecture.ts",
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/FileExplorerTab.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/CoalitionHandshakeModal.tsx",
        "src/types/index.ts",
        "src/utils/ingestionControlPlane.ts",
        "src/utils/onDeviceFs.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/Header.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/MercuryEdgeRipple.tsx",
        "src/components/MercuryFrameGlow.tsx",
        "src/components/MercurySphere.tsx",
        "src/components/MercuryTooltip.tsx",
        "src/components/PWAInstallButton.tsx",
        "src/hooks/useMercuryFrameGlow.ts",
        "src/types/index.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/IngressShieldModal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/architecture.ts",
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/InspireCommandDrawer.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/inspireSearchRouter.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/InteractiveTerminal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/index.ts",
        "src/types/sandbox.ts",
        "src/utils/sandboxEngine.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/IsolatedArtifactFrame.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/artifactPreview.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/KineticMonolithView.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/architecture.ts",
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/MercuryEdgeRipple.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/MercuryFrameGlow.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/MercurySphere.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/assets/images/liquidos_one_logo_1795968114855.jpg"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/MercuryTooltip.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ModelAllowlistModal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/architecture.ts",
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/OriginNexusTab.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/originNexusGovernance.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/PWAInstallButton.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/hooks/usePWAInstall.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/PlayStoreAuditView.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/playStoreAudit.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/PreviewCanvas.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/ArtifactConsoleDrawer.tsx",
        "src/components/IsolatedArtifactFrame.tsx",
        "src/components/MercuryEdgeRipple.tsx",
        "src/components/MercuryFrameGlow.tsx",
        "src/components/MercuryTooltip.tsx",
        "src/hooks/useMercuryFrameGlow.ts",
        "src/services/vectorStore.ts",
        "src/types/index.ts",
        "src/utils/artifactPreview.ts",
        "src/workers/captureWorker.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/PublishTab.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/PlayStoreAuditView.tsx",
        "src/types/sandbox.ts",
        "src/utils/ingestionControlPlane.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/RealistSuiteModal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/realistEcosystem.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/SandboxMetricsView.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/sandbox.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ScriptsBackupsTab.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/index.ts",
        "src/types/sandbox.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/SecurityModal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/securityCrypto.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/SettingsModal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/MercuryEdgeRipple.tsx",
        "src/components/MercuryFrameGlow.tsx",
        "src/components/MercurySphere.tsx",
        "src/hooks/useMercuryFrameGlow.ts",
        "src/types/index.ts",
        "src/utils/mercuryAesthetics.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/Sidebar.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/MercuryEdgeRipple.tsx",
        "src/components/MercuryFrameGlow.tsx",
        "src/components/MercurySphere.tsx",
        "src/components/MercuryTooltip.tsx",
        "src/components/PreviewCanvas.tsx",
        "src/hooks/useMercuryFrameGlow.ts",
        "src/services/templates.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/SourceInventoryModal.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/architecture.ts",
        "src/utils/liquidArchitectureEngine.ts",
        "src/utils/masterSourcesCatalog.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/TestTrendAnalytics.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/testMetricsStore.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/TestingTab.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/TestTrendAnalytics.tsx",
        "src/utils/testMetricsStore.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ToolCallCard.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/index.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/TutorialTab.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/PreviewCanvas.tsx"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/VersionControlDrawer.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/index.ts",
        "src/utils/versionControl.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/WayopenManifestDrawer.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/architecture.ts",
        "src/utils/liquidArchitectureEngine.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/core/CentralAI.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/MercurySphere.tsx",
        "src/types/index.ts",
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/core/CommandConsole.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/ToolCallCard.tsx",
        "src/types/index.ts",
        "src/types/sandbox.ts",
        "src/utils/sandboxEngine.ts",
        "src/utils/toolExecutor.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/core/DirectionalPanel.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/ui/GlassPanel.tsx",
        "src/components/ui/MotionLayer.tsx",
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/core/SpatialNavigation.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/PreviewCanvas.tsx",
        "src/components/core/CentralAI.tsx",
        "src/components/core/CommandConsole.tsx",
        "src/components/core/DirectionalPanel.tsx",
        "src/components/navigation/TransitionController.tsx",
        "src/components/panels/BentoCommandMatrix.tsx",
        "src/components/panels/ProjectWorkspace.tsx",
        "src/components/panels/SystemTelemetry.tsx",
        "src/components/panels/ToolLibrary.tsx",
        "src/types/index.ts",
        "src/types/sandbox.ts",
        "src/utils/ingestionControlPlane.ts",
        "src/utils/realistEcosystem.ts",
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/core/SystemStatus.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/index.ts",
        "src/utils/ingestionControlPlane.ts",
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/navigation/NavigationDock.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/navigation/TransitionController.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/panels/BentoCommandMatrix.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/PreviewCanvas.tsx",
        "src/components/ui/GlassPanel.tsx",
        "src/types/index.ts",
        "src/types/sandbox.ts",
        "src/utils/ingestionControlPlane.ts",
        "src/utils/realistEcosystem.ts",
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/panels/ProjectWorkspace.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/PreviewCanvas.tsx",
        "src/components/ui/StatusIndicator.tsx",
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/panels/QuickAccess.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/panels/RecentActivity.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/types/index.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/panels/SystemTelemetry.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/ui/StatusIndicator.tsx",
        "src/types/sandbox.ts",
        "src/utils/ingestionControlPlane.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/panels/ToolLibrary.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/PreviewCanvas.tsx",
        "src/components/ui/StatusIndicator.tsx",
        "src/utils/codexToolEngine.ts",
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ui/GlassPanel.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/components/MercuryEdgeRipple.tsx",
        "src/components/MercuryFrameGlow.tsx",
        "src/hooks/useMercuryFrameGlow.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ui/LiquidBackdrop.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ui/MotionLayer.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [
        "src/utils/spatialNavigation.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/components/ui/StatusIndicator.tsx",
      "layer": "app_plane_ui_components",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/services/freeLlmClient.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/services/nexusBridge.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [],
      "substrateBindings": [
        "an_nexus/cli.py",
        "an_nexus/audit_log.py",
        "an_nexus/gates.py",
        "an_nexus/signing.py"
      ],
      "bindingMechanism": "fail_closed_cli_subprocess"
    },
    {
      "id": "src/services/sentimentStore.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/services/snapshotPipeline.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [
        "src/services/vectorStore.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/services/templates.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [
        "src/types/index.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/sandboxEngine.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/services/vectorStore.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/engine/recursiveEngine.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [
        "src/adapters/vaultAdapters.ts",
        "src/types/index.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/ingestionControlPlane.ts",
        "src/utils/onDeviceFs.ts",
        "src/utils/securityCrypto.ts",
        "src/utils/versionControl.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/hooks/useAssistantSentiment.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [
        "src/services/sentimentStore.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/hooks/useMercuryFrameGlow.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [
        "src/utils/mercuryAesthetics.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/hooks/usePWAInstall.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/adapters/vaultAdapters.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [
        "src/services/snapshotPipeline.ts",
        "src/services/vectorStore.ts",
        "src/types/index.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/liquidChromeOs.ts",
        "src/utils/securityCrypto.ts",
        "src/utils/sovereignSubstrate.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/workers/captureWorker.ts",
      "layer": "app_plane_services_and_engine",
      "directImports": [
        "src/services/snapshotPipeline.ts",
        "src/services/vectorStore.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/artifactPreview.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/utils/toolExecutor.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/clientEd25519Verifier.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/types/sandbox.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/sandboxEngine.ts",
        "src/utils/securityCrypto.ts"
      ],
      "substrateBindings": [
        "an_nexus/signing.py",
        "an_nexus/contracts/pva_001.schema.json"
      ],
      "bindingMechanism": "ed25519_receipt_verification_parity"
    },
    {
      "id": "src/utils/codeLinter.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/codexToolEngine.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/utils/onDeviceFs.ts",
        "src/utils/toolExecutor.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/contractRegistry.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/utils/securityCrypto.ts"
      ],
      "substrateBindings": [
        "an_nexus/jcs.py",
        "an_nexus/contracts/an_evc_001.schema.json",
        "an_nexus/contracts/pva_001.schema.json",
        "an_nexus/contracts/liq_ledger_v1.schema.json"
      ],
      "bindingMechanism": "rfc8785_jcs_and_schema_parity"
    },
    {
      "id": "src/utils/deploymentOrchestrator.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/types/sandbox.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/onDeviceFs.ts",
        "src/utils/sandboxEngine.ts",
        "src/utils/serverControlPlane.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/environmentVerifier.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/utils/testMetricsStore.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/ingestionControlPlane.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/onDeviceFs.ts",
        "src/utils/securityCrypto.ts",
        "src/utils/versionControl.ts"
      ],
      "substrateBindings": [
        "an_nexus/contracts/global_mode_001.schema.json",
        "an_nexus/access_state.py",
        "an_nexus/audit_log.py"
      ],
      "bindingMechanism": "global_mode_001_fencing_and_ledger_parity"
    },
    {
      "id": "src/utils/inspireSearchRouter.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/intentPipeline.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/engine/recursiveEngine.ts",
        "src/types/index.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/onDeviceFs.ts",
        "src/utils/securityCrypto.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/liquidArchitectureEngine.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/architecture.ts",
        "src/utils/securityCrypto.ts"
      ],
      "substrateBindings": [
        "an_nexus/contracts/ait_pip_001.schema.json",
        "an_nexus/annex.py",
        "an_nexus/gates.py"
      ],
      "bindingMechanism": "ait_pip_001_and_annex_parity"
    },
    {
      "id": "src/utils/liquidChromeOs.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/securityCrypto.ts",
        "src/utils/sovereignSubstrate.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/masterSourcesCatalog.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/utils/contractRegistry.ts",
        "src/utils/liquidArchitectureEngine.ts",
        "src/utils/playStoreAudit.ts",
        "src/utils/securityCrypto.ts",
        "src/utils/sovereignSubstrate.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/mercuryAesthetics.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/onDeviceFs.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/originNexusGovernance.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/playStoreAudit.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/realistEcosystem.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/sandboxEngine.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/types/sandbox.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/securityCrypto.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts"
      ],
      "substrateBindings": [
        "an_nexus/signing.py",
        "an_nexus/digests.py",
        "an_nexus/keystore.py"
      ],
      "bindingMechanism": "ed25519_and_sha256_primitive_parity"
    },
    {
      "id": "src/utils/serverControlPlane.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/ingestionControlPlane.ts",
        "src/utils/onDeviceFs.ts",
        "src/utils/securityCrypto.ts"
      ],
      "substrateBindings": [
        "an_nexus/keystore.py",
        "an_nexus/audit_log.py",
        "an_nexus/signing.py",
        "an_nexus/contracts/global_mode_001.schema.json"
      ],
      "bindingMechanism": "authoritative_pep_key_custody_and_audit_chain"
    },
    {
      "id": "src/utils/serverOsDatabase.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/liquidChromeOs.ts",
        "src/utils/onDeviceFs.ts",
        "src/utils/serverControlPlane.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/sovereignSubstrate.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/utils/securityCrypto.ts"
      ],
      "substrateBindings": [
        "an_nexus/rule_s4.py",
        "an_nexus/vdbe_authorizer.py",
        "an_nexus/native/an_nexus_sqlite/src/lib.rs"
      ],
      "bindingMechanism": "rule_s4_ast_and_vdbe_parity"
    },
    {
      "id": "src/utils/spatialNavigation.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/services/templates.ts",
        "src/types/index.ts",
        "src/utils/codexToolEngine.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/testMetricsStore.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/toolExecutor.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/versionControl.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [
        "src/types/index.ts",
        "src/utils/contractRegistry.ts",
        "src/utils/securityCrypto.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "src/utils/voiceDictation.ts",
      "layer": "app_plane_utils_and_verifiers",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "server.ts",
      "layer": "policy_enforcement_point",
      "directImports": [
        "src/utils/contractRegistry.ts",
        "src/utils/deploymentOrchestrator.ts",
        "src/utils/liquidArchitectureEngine.ts",
        "src/utils/originNexusGovernance.ts",
        "src/utils/playStoreAudit.ts",
        "src/utils/serverControlPlane.ts",
        "src/utils/serverOsDatabase.ts",
        "src/utils/sovereignSubstrate.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/__init__.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/db_migration.py",
        "an_nexus/fts5_search.py",
        "an_nexus/gates.py",
        "an_nexus/jcs.py",
        "an_nexus/rule_s4.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/access_state.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/assertions.py",
        "an_nexus/digests.py",
        "an_nexus/signing.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/annex.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/assertions.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/digests.py",
        "an_nexus/keystore.py",
        "an_nexus/manifest.py",
        "an_nexus/signing.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/audit_log.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/assertions.py",
        "an_nexus/digests.py",
        "an_nexus/signing.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/cli.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/continuity.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/assertions.py",
        "an_nexus/digests.py",
        "an_nexus/signing.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/contracts/ait_pip_001.schema.json",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/contracts/an_evc_001.schema.json",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/contracts/global_mode_001.schema.json",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/contracts/liq_ledger_v1.schema.json",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/contracts/pva_001.schema.json",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/db_migration.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/demo.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/access_state.py",
        "an_nexus/assertions.py",
        "an_nexus/audit_log.py",
        "an_nexus/continuity.py",
        "an_nexus/digests.py",
        "an_nexus/keystore.py",
        "an_nexus/manifest.py",
        "an_nexus/signing.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/digests.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/jcs.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/fts5_search.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/gates.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/jcs.py",
        "an_nexus/rule_s4.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/jcs.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/keystore.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/manifest.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/digests.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/native/an_nexus_sqlite/src/lib.rs",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/native/an_nexus_sqlite/src/python.rs",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/rule_s4.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/signing.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/jcs.py",
        "an_nexus/keystore.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/smoke.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "an_nexus/vdbe_authorizer.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/001_vault_fts_migration.sql",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/__init__.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/audit_append.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/audit_log.py",
        "an_nexus/keystore.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/audit_verify.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/assertions.py",
        "an_nexus/audit_log.py",
        "an_nexus/keystore.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/continuity_summary.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/continuity.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/create_anchor.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/continuity.py",
        "an_nexus/keystore.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/emit_manifest.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/digests.py",
        "an_nexus/manifest.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/gen_key.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/keystore.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/issue_access.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/access_state.py",
        "an_nexus/keystore.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/preflight.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/assertions.py",
        "an_nexus/manifest.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/run_security_gates.py",
      "layer": "immutable_substrate_core",
      "directImports": [],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/transfer_access.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/access_state.py",
        "an_nexus/assertions.py",
        "an_nexus/keystore.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/verify-environment.ts",
      "layer": "immutable_substrate_core",
      "directImports": [
        "src/utils/environmentVerifier.ts"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/verify_annex_a.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/annex.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    },
    {
      "id": "scripts/verify_continuity.py",
      "layer": "immutable_substrate_core",
      "directImports": [
        "an_nexus/assertions.py",
        "an_nexus/continuity.py",
        "an_nexus/keystore.py"
      ],
      "substrateBindings": [],
      "bindingMechanism": null
    }
  ],
  "edges": [
    {
      "from": "src/App.tsx",
      "to": "src/components/ArchitectureView.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/ChatStream.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/CodeEditor.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/ContractHandoffTab.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/DeployModal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/EnterpriseMcpModal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/FileExplorerTab.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/Header.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/IngressShieldModal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/InteractiveTerminal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/KineticMonolithView.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/ModelAllowlistModal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/OriginNexusTab.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/PWAInstallButton.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/PlayStoreAuditView.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/PreviewCanvas.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/PublishTab.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/RealistSuiteModal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/SandboxMetricsView.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/ScriptsBackupsTab.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/SecurityModal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/SettingsModal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/Sidebar.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/SourceInventoryModal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/TestingTab.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/TutorialTab.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/VersionControlDrawer.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/WayopenManifestDrawer.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/core/SpatialNavigation.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/core/SystemStatus.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/navigation/NavigationDock.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/components/ui/LiquidBackdrop.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/engine/recursiveEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/hooks/useAssistantSentiment.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/services/snapshotPipeline.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/services/templates.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/services/vectorStore.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/artifactPreview.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/clientEd25519Verifier.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/codexToolEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/mercuryAesthetics.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/onDeviceFs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/realistEcosystem.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/sandboxEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/toolExecutor.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/App.tsx",
      "to": "src/utils/versionControl.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ArchitectureView.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ArchitectureView.tsx",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ArchitectureView.tsx",
      "to": "src/utils/liquidChromeOs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ArchitectureView.tsx",
      "to": "src/utils/sovereignSubstrate.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ArtifactConsoleDrawer.tsx",
      "to": "src/utils/artifactPreview.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/components/CodeBlock.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/components/InspireCommandDrawer.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/components/MercuryEdgeRipple.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/components/MercuryFrameGlow.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/components/MercurySphere.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/components/MercuryTooltip.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/components/ToolCallCard.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/hooks/useMercuryFrameGlow.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/utils/inspireSearchRouter.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/utils/toolExecutor.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ChatStream.tsx",
      "to": "src/utils/voiceDictation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/CodeEditor.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/CodeEditor.tsx",
      "to": "src/utils/codeLinter.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/CommandHUD.tsx",
      "to": "src/services/nexusBridge.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ContractHandoffTab.tsx",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/DeployModal.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/DeployModal.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/DeployModal.tsx",
      "to": "src/utils/clientEd25519Verifier.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/DeployModal.tsx",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/EnterpriseMcpModal.tsx",
      "to": "src/types/architecture.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/EnterpriseMcpModal.tsx",
      "to": "src/utils/liquidArchitectureEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/FileExplorerTab.tsx",
      "to": "src/components/CoalitionHandshakeModal.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/FileExplorerTab.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/FileExplorerTab.tsx",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/FileExplorerTab.tsx",
      "to": "src/utils/onDeviceFs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Header.tsx",
      "to": "src/components/MercuryEdgeRipple.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Header.tsx",
      "to": "src/components/MercuryFrameGlow.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Header.tsx",
      "to": "src/components/MercurySphere.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Header.tsx",
      "to": "src/components/MercuryTooltip.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Header.tsx",
      "to": "src/components/PWAInstallButton.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Header.tsx",
      "to": "src/hooks/useMercuryFrameGlow.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Header.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/IngressShieldModal.tsx",
      "to": "src/types/architecture.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/IngressShieldModal.tsx",
      "to": "src/utils/liquidArchitectureEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/InspireCommandDrawer.tsx",
      "to": "src/utils/inspireSearchRouter.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/InteractiveTerminal.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/InteractiveTerminal.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/InteractiveTerminal.tsx",
      "to": "src/utils/sandboxEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/IsolatedArtifactFrame.tsx",
      "to": "src/utils/artifactPreview.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/KineticMonolithView.tsx",
      "to": "src/types/architecture.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/KineticMonolithView.tsx",
      "to": "src/utils/liquidArchitectureEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/MercurySphere.tsx",
      "to": "src/assets/images/liquidos_one_logo_1795968114855.jpg",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ModelAllowlistModal.tsx",
      "to": "src/types/architecture.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ModelAllowlistModal.tsx",
      "to": "src/utils/liquidArchitectureEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/OriginNexusTab.tsx",
      "to": "src/utils/originNexusGovernance.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PWAInstallButton.tsx",
      "to": "src/hooks/usePWAInstall.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PlayStoreAuditView.tsx",
      "to": "src/utils/playStoreAudit.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/components/ArtifactConsoleDrawer.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/components/IsolatedArtifactFrame.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/components/MercuryEdgeRipple.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/components/MercuryFrameGlow.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/components/MercuryTooltip.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/hooks/useMercuryFrameGlow.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/services/vectorStore.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/utils/artifactPreview.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PreviewCanvas.tsx",
      "to": "src/workers/captureWorker.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PublishTab.tsx",
      "to": "src/components/PlayStoreAuditView.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PublishTab.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/PublishTab.tsx",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/RealistSuiteModal.tsx",
      "to": "src/utils/realistEcosystem.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SandboxMetricsView.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ScriptsBackupsTab.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ScriptsBackupsTab.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SecurityModal.tsx",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SettingsModal.tsx",
      "to": "src/components/MercuryEdgeRipple.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SettingsModal.tsx",
      "to": "src/components/MercuryFrameGlow.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SettingsModal.tsx",
      "to": "src/components/MercurySphere.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SettingsModal.tsx",
      "to": "src/hooks/useMercuryFrameGlow.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SettingsModal.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SettingsModal.tsx",
      "to": "src/utils/mercuryAesthetics.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Sidebar.tsx",
      "to": "src/components/MercuryEdgeRipple.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Sidebar.tsx",
      "to": "src/components/MercuryFrameGlow.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Sidebar.tsx",
      "to": "src/components/MercurySphere.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Sidebar.tsx",
      "to": "src/components/MercuryTooltip.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Sidebar.tsx",
      "to": "src/components/PreviewCanvas.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Sidebar.tsx",
      "to": "src/hooks/useMercuryFrameGlow.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/Sidebar.tsx",
      "to": "src/services/templates.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SourceInventoryModal.tsx",
      "to": "src/types/architecture.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SourceInventoryModal.tsx",
      "to": "src/utils/liquidArchitectureEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/SourceInventoryModal.tsx",
      "to": "src/utils/masterSourcesCatalog.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/TestTrendAnalytics.tsx",
      "to": "src/utils/testMetricsStore.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/TestingTab.tsx",
      "to": "src/components/TestTrendAnalytics.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/TestingTab.tsx",
      "to": "src/utils/testMetricsStore.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ToolCallCard.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/TutorialTab.tsx",
      "to": "src/components/PreviewCanvas.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/VersionControlDrawer.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/VersionControlDrawer.tsx",
      "to": "src/utils/versionControl.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/WayopenManifestDrawer.tsx",
      "to": "src/types/architecture.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/WayopenManifestDrawer.tsx",
      "to": "src/utils/liquidArchitectureEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/CentralAI.tsx",
      "to": "src/components/MercurySphere.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/CentralAI.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/CentralAI.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/CommandConsole.tsx",
      "to": "src/components/ToolCallCard.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/CommandConsole.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/CommandConsole.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/CommandConsole.tsx",
      "to": "src/utils/sandboxEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/CommandConsole.tsx",
      "to": "src/utils/toolExecutor.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/DirectionalPanel.tsx",
      "to": "src/components/ui/GlassPanel.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/DirectionalPanel.tsx",
      "to": "src/components/ui/MotionLayer.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/DirectionalPanel.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/components/PreviewCanvas.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/components/core/CentralAI.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/components/core/CommandConsole.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/components/core/DirectionalPanel.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/components/navigation/TransitionController.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/components/panels/BentoCommandMatrix.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/components/panels/ProjectWorkspace.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/components/panels/SystemTelemetry.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/components/panels/ToolLibrary.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/utils/realistEcosystem.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SpatialNavigation.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SystemStatus.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SystemStatus.tsx",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/core/SystemStatus.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/navigation/NavigationDock.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/navigation/TransitionController.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/BentoCommandMatrix.tsx",
      "to": "src/components/PreviewCanvas.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/BentoCommandMatrix.tsx",
      "to": "src/components/ui/GlassPanel.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/BentoCommandMatrix.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/BentoCommandMatrix.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/BentoCommandMatrix.tsx",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/BentoCommandMatrix.tsx",
      "to": "src/utils/realistEcosystem.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/BentoCommandMatrix.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/ProjectWorkspace.tsx",
      "to": "src/components/PreviewCanvas.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/ProjectWorkspace.tsx",
      "to": "src/components/ui/StatusIndicator.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/ProjectWorkspace.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/RecentActivity.tsx",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/SystemTelemetry.tsx",
      "to": "src/components/ui/StatusIndicator.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/SystemTelemetry.tsx",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/SystemTelemetry.tsx",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/ToolLibrary.tsx",
      "to": "src/components/PreviewCanvas.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/ToolLibrary.tsx",
      "to": "src/components/ui/StatusIndicator.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/ToolLibrary.tsx",
      "to": "src/utils/codexToolEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/panels/ToolLibrary.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ui/GlassPanel.tsx",
      "to": "src/components/MercuryEdgeRipple.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ui/GlassPanel.tsx",
      "to": "src/components/MercuryFrameGlow.tsx",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ui/GlassPanel.tsx",
      "to": "src/hooks/useMercuryFrameGlow.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/components/ui/MotionLayer.tsx",
      "to": "src/utils/spatialNavigation.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/services/nexusBridge.ts",
      "to": "an_nexus/cli.py",
      "type": "fail_closed_cli_subprocess"
    },
    {
      "from": "src/services/nexusBridge.ts",
      "to": "an_nexus/audit_log.py",
      "type": "fail_closed_cli_subprocess"
    },
    {
      "from": "src/services/nexusBridge.ts",
      "to": "an_nexus/gates.py",
      "type": "fail_closed_cli_subprocess"
    },
    {
      "from": "src/services/nexusBridge.ts",
      "to": "an_nexus/signing.py",
      "type": "fail_closed_cli_subprocess"
    },
    {
      "from": "src/services/snapshotPipeline.ts",
      "to": "src/services/vectorStore.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/services/templates.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/services/templates.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/services/templates.ts",
      "to": "src/utils/sandboxEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/engine/recursiveEngine.ts",
      "to": "src/adapters/vaultAdapters.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/engine/recursiveEngine.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/engine/recursiveEngine.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/engine/recursiveEngine.ts",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/engine/recursiveEngine.ts",
      "to": "src/utils/onDeviceFs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/engine/recursiveEngine.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/engine/recursiveEngine.ts",
      "to": "src/utils/versionControl.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/hooks/useAssistantSentiment.ts",
      "to": "src/services/sentimentStore.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/hooks/useMercuryFrameGlow.ts",
      "to": "src/utils/mercuryAesthetics.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/adapters/vaultAdapters.ts",
      "to": "src/services/snapshotPipeline.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/adapters/vaultAdapters.ts",
      "to": "src/services/vectorStore.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/adapters/vaultAdapters.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/adapters/vaultAdapters.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/adapters/vaultAdapters.ts",
      "to": "src/utils/liquidChromeOs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/adapters/vaultAdapters.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/adapters/vaultAdapters.ts",
      "to": "src/utils/sovereignSubstrate.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/workers/captureWorker.ts",
      "to": "src/services/snapshotPipeline.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/workers/captureWorker.ts",
      "to": "src/services/vectorStore.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/artifactPreview.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/artifactPreview.ts",
      "to": "src/utils/toolExecutor.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/clientEd25519Verifier.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/clientEd25519Verifier.ts",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/clientEd25519Verifier.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/clientEd25519Verifier.ts",
      "to": "src/utils/sandboxEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/clientEd25519Verifier.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/clientEd25519Verifier.ts",
      "to": "an_nexus/signing.py",
      "type": "ed25519_receipt_verification_parity"
    },
    {
      "from": "src/utils/clientEd25519Verifier.ts",
      "to": "an_nexus/contracts/pva_001.schema.json",
      "type": "ed25519_receipt_verification_parity"
    },
    {
      "from": "src/utils/codexToolEngine.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/codexToolEngine.ts",
      "to": "src/utils/onDeviceFs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/codexToolEngine.ts",
      "to": "src/utils/toolExecutor.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/contractRegistry.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/contractRegistry.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/contractRegistry.ts",
      "to": "an_nexus/jcs.py",
      "type": "rfc8785_jcs_and_schema_parity"
    },
    {
      "from": "src/utils/contractRegistry.ts",
      "to": "an_nexus/contracts/an_evc_001.schema.json",
      "type": "rfc8785_jcs_and_schema_parity"
    },
    {
      "from": "src/utils/contractRegistry.ts",
      "to": "an_nexus/contracts/pva_001.schema.json",
      "type": "rfc8785_jcs_and_schema_parity"
    },
    {
      "from": "src/utils/contractRegistry.ts",
      "to": "an_nexus/contracts/liq_ledger_v1.schema.json",
      "type": "rfc8785_jcs_and_schema_parity"
    },
    {
      "from": "src/utils/deploymentOrchestrator.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/deploymentOrchestrator.ts",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/deploymentOrchestrator.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/deploymentOrchestrator.ts",
      "to": "src/utils/onDeviceFs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/deploymentOrchestrator.ts",
      "to": "src/utils/sandboxEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/deploymentOrchestrator.ts",
      "to": "src/utils/serverControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/environmentVerifier.ts",
      "to": "src/utils/testMetricsStore.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/ingestionControlPlane.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/ingestionControlPlane.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/ingestionControlPlane.ts",
      "to": "src/utils/onDeviceFs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/ingestionControlPlane.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/ingestionControlPlane.ts",
      "to": "src/utils/versionControl.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/ingestionControlPlane.ts",
      "to": "an_nexus/contracts/global_mode_001.schema.json",
      "type": "global_mode_001_fencing_and_ledger_parity"
    },
    {
      "from": "src/utils/ingestionControlPlane.ts",
      "to": "an_nexus/access_state.py",
      "type": "global_mode_001_fencing_and_ledger_parity"
    },
    {
      "from": "src/utils/ingestionControlPlane.ts",
      "to": "an_nexus/audit_log.py",
      "type": "global_mode_001_fencing_and_ledger_parity"
    },
    {
      "from": "src/utils/intentPipeline.ts",
      "to": "src/engine/recursiveEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/intentPipeline.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/intentPipeline.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/intentPipeline.ts",
      "to": "src/utils/onDeviceFs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/intentPipeline.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/liquidArchitectureEngine.ts",
      "to": "src/types/architecture.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/liquidArchitectureEngine.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/liquidArchitectureEngine.ts",
      "to": "an_nexus/contracts/ait_pip_001.schema.json",
      "type": "ait_pip_001_and_annex_parity"
    },
    {
      "from": "src/utils/liquidArchitectureEngine.ts",
      "to": "an_nexus/annex.py",
      "type": "ait_pip_001_and_annex_parity"
    },
    {
      "from": "src/utils/liquidArchitectureEngine.ts",
      "to": "an_nexus/gates.py",
      "type": "ait_pip_001_and_annex_parity"
    },
    {
      "from": "src/utils/liquidChromeOs.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/liquidChromeOs.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/liquidChromeOs.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/liquidChromeOs.ts",
      "to": "src/utils/sovereignSubstrate.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/masterSourcesCatalog.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/masterSourcesCatalog.ts",
      "to": "src/utils/liquidArchitectureEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/masterSourcesCatalog.ts",
      "to": "src/utils/playStoreAudit.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/masterSourcesCatalog.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/masterSourcesCatalog.ts",
      "to": "src/utils/sovereignSubstrate.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/onDeviceFs.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/sandboxEngine.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/sandboxEngine.ts",
      "to": "src/types/sandbox.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/securityCrypto.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/securityCrypto.ts",
      "to": "an_nexus/signing.py",
      "type": "ed25519_and_sha256_primitive_parity"
    },
    {
      "from": "src/utils/securityCrypto.ts",
      "to": "an_nexus/digests.py",
      "type": "ed25519_and_sha256_primitive_parity"
    },
    {
      "from": "src/utils/securityCrypto.ts",
      "to": "an_nexus/keystore.py",
      "type": "ed25519_and_sha256_primitive_parity"
    },
    {
      "from": "src/utils/serverControlPlane.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/serverControlPlane.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/serverControlPlane.ts",
      "to": "src/utils/ingestionControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/serverControlPlane.ts",
      "to": "src/utils/onDeviceFs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/serverControlPlane.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/serverControlPlane.ts",
      "to": "an_nexus/keystore.py",
      "type": "authoritative_pep_key_custody_and_audit_chain"
    },
    {
      "from": "src/utils/serverControlPlane.ts",
      "to": "an_nexus/audit_log.py",
      "type": "authoritative_pep_key_custody_and_audit_chain"
    },
    {
      "from": "src/utils/serverControlPlane.ts",
      "to": "an_nexus/signing.py",
      "type": "authoritative_pep_key_custody_and_audit_chain"
    },
    {
      "from": "src/utils/serverControlPlane.ts",
      "to": "an_nexus/contracts/global_mode_001.schema.json",
      "type": "authoritative_pep_key_custody_and_audit_chain"
    },
    {
      "from": "src/utils/serverOsDatabase.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/serverOsDatabase.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/serverOsDatabase.ts",
      "to": "src/utils/liquidChromeOs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/serverOsDatabase.ts",
      "to": "src/utils/onDeviceFs.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/serverOsDatabase.ts",
      "to": "src/utils/serverControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/sovereignSubstrate.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/sovereignSubstrate.ts",
      "to": "an_nexus/rule_s4.py",
      "type": "rule_s4_ast_and_vdbe_parity"
    },
    {
      "from": "src/utils/sovereignSubstrate.ts",
      "to": "an_nexus/vdbe_authorizer.py",
      "type": "rule_s4_ast_and_vdbe_parity"
    },
    {
      "from": "src/utils/sovereignSubstrate.ts",
      "to": "an_nexus/native/an_nexus_sqlite/src/lib.rs",
      "type": "rule_s4_ast_and_vdbe_parity"
    },
    {
      "from": "src/utils/spatialNavigation.ts",
      "to": "src/services/templates.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/spatialNavigation.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/spatialNavigation.ts",
      "to": "src/utils/codexToolEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/toolExecutor.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/versionControl.ts",
      "to": "src/types/index.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/versionControl.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "src/utils/versionControl.ts",
      "to": "src/utils/securityCrypto.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "server.ts",
      "to": "src/utils/contractRegistry.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "server.ts",
      "to": "src/utils/deploymentOrchestrator.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "server.ts",
      "to": "src/utils/liquidArchitectureEngine.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "server.ts",
      "to": "src/utils/originNexusGovernance.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "server.ts",
      "to": "src/utils/playStoreAudit.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "server.ts",
      "to": "src/utils/serverControlPlane.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "server.ts",
      "to": "src/utils/serverOsDatabase.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "server.ts",
      "to": "src/utils/sovereignSubstrate.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/__init__.py",
      "to": "an_nexus/db_migration.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/__init__.py",
      "to": "an_nexus/fts5_search.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/__init__.py",
      "to": "an_nexus/gates.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/__init__.py",
      "to": "an_nexus/jcs.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/__init__.py",
      "to": "an_nexus/rule_s4.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/access_state.py",
      "to": "an_nexus/assertions.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/access_state.py",
      "to": "an_nexus/digests.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/access_state.py",
      "to": "an_nexus/signing.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/assertions.py",
      "to": "an_nexus/digests.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/assertions.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/assertions.py",
      "to": "an_nexus/manifest.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/assertions.py",
      "to": "an_nexus/signing.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/audit_log.py",
      "to": "an_nexus/assertions.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/audit_log.py",
      "to": "an_nexus/digests.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/audit_log.py",
      "to": "an_nexus/signing.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/continuity.py",
      "to": "an_nexus/assertions.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/continuity.py",
      "to": "an_nexus/digests.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/continuity.py",
      "to": "an_nexus/signing.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/demo.py",
      "to": "an_nexus/access_state.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/demo.py",
      "to": "an_nexus/assertions.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/demo.py",
      "to": "an_nexus/audit_log.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/demo.py",
      "to": "an_nexus/continuity.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/demo.py",
      "to": "an_nexus/digests.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/demo.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/demo.py",
      "to": "an_nexus/manifest.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/demo.py",
      "to": "an_nexus/signing.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/digests.py",
      "to": "an_nexus/jcs.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/gates.py",
      "to": "an_nexus/jcs.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/gates.py",
      "to": "an_nexus/rule_s4.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/manifest.py",
      "to": "an_nexus/digests.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/signing.py",
      "to": "an_nexus/jcs.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "an_nexus/signing.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/audit_append.py",
      "to": "an_nexus/audit_log.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/audit_append.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/audit_verify.py",
      "to": "an_nexus/assertions.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/audit_verify.py",
      "to": "an_nexus/audit_log.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/audit_verify.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/continuity_summary.py",
      "to": "an_nexus/continuity.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/create_anchor.py",
      "to": "an_nexus/continuity.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/create_anchor.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/emit_manifest.py",
      "to": "an_nexus/digests.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/emit_manifest.py",
      "to": "an_nexus/manifest.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/gen_key.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/issue_access.py",
      "to": "an_nexus/access_state.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/issue_access.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/preflight.py",
      "to": "an_nexus/assertions.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/preflight.py",
      "to": "an_nexus/manifest.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/transfer_access.py",
      "to": "an_nexus/access_state.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/transfer_access.py",
      "to": "an_nexus/assertions.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/transfer_access.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/verify-environment.ts",
      "to": "src/utils/environmentVerifier.ts",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/verify_annex_a.py",
      "to": "an_nexus/annex.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/verify_continuity.py",
      "to": "an_nexus/assertions.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/verify_continuity.py",
      "to": "an_nexus/continuity.py",
      "type": "static_or_lazy_import"
    },
    {
      "from": "scripts/verify_continuity.py",
      "to": "an_nexus/keystore.py",
      "type": "static_or_lazy_import"
    }
  ]
}
````

---

## File: `02-ARCHITECTURE/SYSTEM-OVERVIEW.md`

- Bytes: 8420 | SHA-256: `02a6fc62f0190bfe226d168a837a68aa637bf075cc9a45ef13fde7cdb0b27187`

````markdown
# LiquidOS ONE — Tier 02 System Architecture Overview

**Epoch:** 8 (Tier 02 Architecture)  
**Audit Baseline:** Epoch 7 Fusion Hardening Sealed  
**Topology:** Dual-Plane Architecture — AI Studio Application Plane + Freebuff Sovereign Substrate Plane

---

## 1. Architectural Thesis

LiquidOS ONE unifies two distinct architectural planes into a single verifiable engineering system:

1. **AI Studio Application Plane (`server.ts`, `src/`)**: Interactive React 19 / Vite workspace, spatial command UI, isolated live artifact preview sandbox, autonomous recursive loop (`src/engine/recursiveEngine.ts`), Puter/sandbox tool execution, and HTTP Policy Enforcement Point (`server.ts`).
2. **Freebuff Sovereign Substrate Plane (`an_nexus/`, `scripts/`)**: Cryptographic root of trust, RFC 8785 JSON Canonicalization Scheme (`an_nexus/jcs.py`), Rule S4 SQL AST + SQLite VDBE authorizer (`an_nexus/rule_s4.py`, `an_nexus/vdbe_authorizer.py`), native Rust SQLite binding (`an_nexus/native/an_nexus_sqlite/`), Ed25519 key custody & audit log chaining (`an_nexus/keystore.py`, `an_nexus/signing.py`, `an_nexus/audit_log.py`), and JSON Schema contract definitions (`an_nexus/contracts/`).

The guiding invariant is strict subordination: **the Substrate constrains the Application Plane.** No browser UI action or agent synthesis step may bypass the Policy Enforcement Point (`server.ts`) or forge cryptographic provenance outside the Immutable Core (`an_nexus/`).

---

## 2. Authoritative Trust Boundary

```text
+-------------------------------------------------------------------------+
| UNTRUSTED / INTERACTIVE BROWSER CLIENT (src/components/, React SPA)     |
|  - Code-split heavy views (React.lazy + Suspense)                       |
|  - IsolatedArtifactFrame (sandbox="allow-scripts allow-forms            |
|    allow-modals", strict event.source verification)                     |
|  - Client-side Ed25519 verifier (src/utils/clientEd25519Verifier.ts)    |
+------------------------------------+------------------------------------+
                                     | HTTPS / Same-Origin JSON + Bearer/Cookie
                                     | + X-Workspace-Id + X-Request-Nonce
                                     v
+-------------------------------------------------------------------------+
| POLICY ENFORCEMENT POINT (PEP) — server.ts (Node.js v22 Express)        |
|  - Fail-closed session guard: POST /api/control-plane/session requires  |
|    CONTROL_PLANE_ADMIN_SECRET + crypto.timingSafeEqual (403 if unset)   |
|  - RBAC + Workspace Scope + Anti-Replay Nonce + Origin/CSRF check       |
|  - Authoritative Control Plane engine (src/utils/serverControlPlane.ts) |
|  - SSRF-safe outbound HTTP validator (assertSafePublicHttpUrl)          |
|  - Sandboxed JS/Python tool executor & Origin Nexus Jira REST proxy     |
|  - Subprocess bridge: src/services/nexusBridge.ts (execFile, stdin JSON)|
+------------------------------------+------------------------------------+
                                     | Fail-closed CLI / Cross-Runtime
                                     | Canonical Contracts (JCS / AN-EVC-001)
                                     v
+-------------------------------------------------------------------------+
| IMMUTABLE CORE — an_nexus/ & scripts/ (Freebuff Sovereign Substrate)    |
|  - an_nexus/jcs.py            : RFC 8785 bit-exact canonicalization       |
|  - an_nexus/signing.py        : Ed25519 attestation & keystore custody  |
|  - an_nexus/audit_log.py      : Hash-chained ledger + continuity proof  |
|  - an_nexus/rule_s4.py        : Lexical SQL AST single-SELECT guard     |
|  - an_nexus/vdbe_authorizer.py: SQLite VDBE read-only authorizer        |
|  - an_nexus/contracts/*.json  : AN-EVC-001, PVA-001, GLOBAL-MODE-001,   |
|                                 AIT-PIP-001, LIQ-LEDGER-v1 schemas      |
|  - scripts/run_security_gates.py & verify_*.py: CI blocking gates       |
+-------------------------------------------------------------------------+
```

### Layer Responsibilities

| Layer | Directory / File | Role in Trust Boundary |
| :--- | :--- | :--- |
| **Immutable Core** | `an_nexus/`, `an_nexus/contracts/` | Canonical truth: JCS byte-equality, Ed25519 signing/key custody, hash-chained audit ledger, Rule S4 & VDBE SQL confinement, and formal contract schemas (`AN-EVC-001`, `PVA-001`, `GLOBAL-MODE-001`, `AIT-PIP-001`, `LIQ-LEDGER-v1`). |
| **Substrate Verification Gates** | `scripts/`, `tests/` | Standalone Python/TS gate runners (`run_security_gates.py`, `audit_verify.py`, `verify_annex_a.py`, `verify_continuity.py`, `preflight.py`) enforcing preflight and CI checks. |
| **Policy Enforcement Point (PEP)** | `server.ts`, `src/utils/serverControlPlane.ts`, `src/services/nexusBridge.ts` | Mediates every privileged action: enforces fail-closed `CONTROL_PLANE_ADMIN_SECRET` session minting, RBAC (`viewer` / `operator` / `admin`), anti-replay nonces, `GLOBAL-MODE-001` fencing, SSRF protection, and fail-closed delegation to `an_nexus/cli.py`. |
| **Verification & Utility Layer** | `src/utils/` | TypeScript runtime mirrors and cryptographic verifiers (`contractRegistry.ts`, `securityCrypto.ts`, `clientEd25519Verifier.ts`, `sovereignSubstrate.ts`, `ingestionControlPlane.ts`, `deploymentOrchestrator.ts`) that enforce parity with `an_nexus/` schemas. |
| **Application & UI Plane** | `src/App.tsx`, `src/components/`, `src/engine/`, `src/services/` | User-facing workbench, spatial command stage, live sandbox iframe (`IsolatedArtifactFrame.tsx`), chat & recursive synthesis loop, and read-back verification panels. Treated as untrusted for authorization decisions. |

---

## 3. Cross-Runtime Parity & Bridge Contracts

1. **Canonical Serialization (`JCS / RFC 8785`)**:
   - Python substrate: `an_nexus/jcs.py`
   - TypeScript verifier: `src/utils/contractRegistry.ts` (`canonicalize`, `assertSafeIntegerLiterals`, `validateEnvelope`, `digestCanonical`)
   - Contract schemas: `an_nexus/contracts/an_evc_001.schema.json`, `an_nexus/contracts/pva_001.schema.json`, `an_nexus/contracts/liq_ledger_v1.schema.json`
2. **Cryptographic Custody & Receipts (`Ed25519`)**:
   - Python substrate: `an_nexus/keystore.py`, `an_nexus/signing.py`, `an_nexus/audit_log.py`
   - Server PEP custody: `src/utils/serverControlPlane.ts` (persisted mode `0600` key custody under gitignored `.control-plane-state/signing-key.json`)
   - Browser independent verification: `src/utils/securityCrypto.ts`, `src/utils/clientEd25519Verifier.ts` (WebCrypto Ed25519 signature verification)
3. **Rule S4 SQL AST & VDBE Isolation**:
   - Python/Rust substrate: `an_nexus/rule_s4.py`, `an_nexus/vdbe_authorizer.py`, `an_nexus/native/an_nexus_sqlite/`
   - TypeScript PEP & verifier: `src/utils/sovereignSubstrate.ts` (`validateSqlRuleS4`, `verifyIngressToken`, `appendSubstrateLedger`, `verifySubstrateLedger`) enforced by `server.ts`
4. **Fail-Closed Subprocess Bridge**:
   - `src/services/nexusBridge.ts` invokes `an_nexus/cli.py` via `execFile` (no shell interpolation, JSON passed over `stdin`), throwing immediately on non-zero exit or malformed JSON so callers cannot fall back to optimistic authorization.
5. **Global Fencing (`GLOBAL-MODE-001`)**:
   - Schema: `an_nexus/contracts/global_mode_001.schema.json`
   - State enforcement: `src/utils/ingestionControlPlane.ts` & `src/utils/serverControlPlane.ts` (`ACTIVE`, `RESTRICTED`, `LOCKDOWN`), invalidating tokens/permits upon lockdown transition.

---

## 4. Physical Runtime Topology (Ports & Isolation)

| Endpoint / Surface | Purpose | Security Boundary |
| :--- | :--- | :--- |
| `0.0.0.0:3000` (`server.ts`) | Primary Express PEP + Vite SPA / static `dist/` server | Enforces session JWTs, RBAC, origin/CSRF checks, and SSRF validation. |
| `127.0.0.1:17373` (Kernel / Loopback IPC spec) | Local Rust/Substrate daemon IPC target | Loopback-only, constant-time Bearer token check via `crypto.timingSafeEqual`. |
| `127.0.0.1:4910` (Target Egress Proxy) | Planned loopback sandbox proxy for `freeLlmClient.ts` | Required L7 egress chokepoint to prevent unmediated external LLM routing from browser code (see `THREAT-MODEL.md`). |
| Sandboxed `<iframe>` (`IsolatedArtifactFrame.tsx`) | Live preview execution for generated React/HTML artifacts | `sandbox="allow-scripts allow-forms allow-modals"` without `allow-same-origin`; `postMessage` validates `event.source === iframe.contentWindow`. |
````

---

## File: `02-ARCHITECTURE/THREAT-MODEL.md`

- Bytes: 7112 | SHA-256: `8edf15aec056be2e593d6c13de2e4b2da88f7655f74b0145eb427a2157a5e079`

````markdown
# LiquidOS ONE — Tier 02 Threat Model

**Epoch:** 8 (Tier 02 Architecture)  
**Scope:** Fusion Boundary between AI Studio App Plane (`server.ts`, `src/`) and Freebuff Substrate Plane (`an_nexus/`, `scripts/`)

---

## 1. Resolved Threats (Verified in Epoch 7)

### T-01 (P0): Unauthenticated Control-Plane Session Minting Bypass
- **Original Risk:** `POST /api/control-plane/session` in `server.ts` previously permitted session JWT issuance when `CONTROL_PLANE_ADMIN_SECRET` was unset as long as `Origin` or `Sec-Fetch-Site: same-origin` headers were present. Any local script or same-origin scriptable context could mint an `admin`-scoped control-plane token without presenting a server secret.
- **Implemented Mitigation (`server.ts`):**
  - Added a strict fail-closed guard: when `process.env.CONTROL_PLANE_ADMIN_SECRET?.trim()` is missing or empty, the endpoint immediately returns **`403 Forbidden`** (`code: 'ERR_CONTROL_PLANE_SECRET_MISSING'`) and never mints a JWT.
  - Replaced plain equality checks on `X-Control-Plane-Secret` with constant-time length-checked `crypto.timingSafeEqual(suppliedBuf, expectedBuf)`, returning `401 ERR_UNAUTHENTICATED` on mismatch.
  - Added `CONTROL_PLANE_ADMIN_SECRET=` placeholder to `.env.example`.
- **Status:** **RESOLVED** (verified by `tsc --noEmit`, `vitest`, and `vite build` in Epoch 7).

### T-02 (P1): Runtime State & Firebase Configuration Secret Leakage
- **Original Risk:** `.control-plane-state/` runtime snapshots and `firebase-applet-config.json` (containing `apiKey` and `oAuthClientId`) alongside `firebase-blueprint.json` and `firestore.rules` risked accidental inclusion in repository exports or future version control commits. Additionally, `.env.example` contained duplicated Jira lines.
- **Implemented Mitigation:**
  - Updated `.gitignore` to ignore `.control-plane-state/`, `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`, and `*.local`.
  - Migrated Firebase client keys into gitignored `.env.local` (`VITE_FIREBASE_*`) and cleared literal `apiKey` / `oAuthClientId` values from `firebase-applet-config.json`.
  - Updated `vite.config.ts` to use `loadEnv(mode, process.cwd(), '')` and inject only `VITE_FIREBASE_*` keys cleanly via `define`.
  - Cleaned duplicate entries in `.env.example` and documented `VITE_FIREBASE_*` placeholders.
  - *Environmental Note:* No `.git` repository exists in this AI Studio container (`git rm -r --cached` exited `128`), so `.gitignore` enforces isolation for any subsequent Git initialization while `.env.local` holds the runtime config out of tracked files.
- **Status:** **RESOLVED**.

### T-03 (P2): Monolithic Client Bundle DoS / Blocking Initial Paint
- **Original Risk:** `src/App.tsx` (108 KB) and `src/components/core/SpatialNavigation.tsx` statically imported heavy workbench modules (`ArchitectureView`, `BentoCommandMatrix`, `TestingTab`, `FileExplorerTab`, `TutorialTab`), producing a single large blocking main chunk that delayed initial hydration and degraded responsiveness under constrained memory budgets.
- **Implemented Mitigation (`src/App.tsx`, `src/components/core/SpatialNavigation.tsx`):**
  - Converted `FileExplorerTab`, `ArchitectureView`, `TestingTab`, `TutorialTab`, `SpatialNavigation`, and `BentoCommandMatrix` to `React.lazy()` dynamic imports wrapped in `<Suspense>` boundaries.
  - Verified chunk splitting in `vite build`: `FileExplorerTab` (60.78 kB), `ArchitectureView` (64.10 kB), `BentoCommandMatrix` (68.79 kB), `SpatialNavigation` (100.56 kB), `TestingTab` (548.26 kB), and `TutorialTab` (10.24 kB) now emit as separate on-demand chunks.
- **Status:** **RESOLVED**.

---

## 2. Active & Next-Tier Threats

### T-04 (HIGH — Active Mitigation Target): Unmediated Browser LLM Routing via `src/services/freeLlmClient.ts`
- **Attack Surface (`src/services/freeLlmClient.ts`):**
  - `freeLlmClient.ts` instantiates the OpenAI browser SDK (`new OpenAI({ ..., dangerouslyAllowBrowser: true })`) with `baseURL` resolved from `import.meta.env.VITE_FREE_LLM_API_BASE` (defaulting to `http://localhost:3001/v1`) and accepts runtime `overrides?: { baseURL?: string; apiKey?: string }`.
- **Threat Scenarios:**
  1. **Code & Prompt Exfiltration:** If `VITE_FREE_LLM_API_BASE` or `overrides.baseURL` points to a non-loopback or malicious host, workspace files, system prompts, and architectural context leave the browser directly without passing through `server.ts` (PEP) or `an_nexus` (`AIT-PIP-001` / audit ledger).
  2. **Credential Exposure in Client Bundle:** Supplying real provider API keys via `VITE_FREE_LLM_API_KEY` or `dangerouslyAllowBrowser: true` exposes bearer credentials inside client browser memory and DevTools network traces.
  3. **SSRF / Internal Network Pivot:** Unvalidated `baseURL` overrides in browser-triggered requests or forwarded gateway configs can target unintended LAN/metadata endpoints if not strictly constrained.
- **Required Containment Architecture — `:4910` Loopback Egress Proxy:**
  - **Loopback-Only Client Binding:** Constrain `freeLlmClient.ts` (`resolveFreeLlmGatewayConfig` and `createFreeLlmClient`) to route **exclusively** through the local loopback egress proxy at **`http://127.0.0.1:4910/v1`**, rejecting non-loopback `baseURL` overrides (`fail-closed` unless hostname is `127.0.0.1` / `localhost` on the approved proxy port).
  - **PEP Credential Isolation:** Remove real upstream API keys from browser `VITE_*` variables and deprecate `dangerouslyAllowBrowser: true` direct external calls; inject upstream provider credentials solely inside the Trusted Control Plane / `:4910` proxy process.
  - **L7 Outbound Inspection & Audit Chaining:** All traffic traversing `127.0.0.1:4910` must pass through domain allowlisting, private-IP/SSRF filtering, `AIT-PIP-001` prompt-injection telemetry checks, and emit tamper-evident ledger entries linked to the `an_nexus` hash chain.
  - **Cross-Plane Alignment:** Pair `:4910` egress mediation with the `127.0.0.1:17373` control-plane loopback channel (`crypto.timingSafeEqual` Bearer verification) so compromised browser code can neither exfiltrate workspace state nor spoof model routing.

### T-05 (LOW — Mitigated by Design): Untrusted Artifact Execution in Live Preview
- **Control (`src/components/IsolatedArtifactFrame.tsx`, `src/utils/artifactPreview.ts`):**
  - Renders user/AI snippets inside an isolated `<iframe sandbox="allow-scripts allow-forms allow-modals">` **without** `allow-same-origin` and validates console `postMessage` frames via strict `event.source === iframeRef.current.contentWindow` identity checks.
- **Residual Requirement:** Never add `allow-same-origin` or `allow-top-navigation` to the artifact preview iframe.

### T-06 (LOW — Mitigated by Design): SSRF on Server Fetch & Jira Integration
- **Control (`server.ts`):**
  - `/api/tools/fetch` and `getValidatedJiraConfig()` validate URLs via `assertSafePublicHttpUrl()` (DNS resolution check blocking loopback, link-local `169.254.0.0/16`, RFC1918 private CIDRs, and `redirect: 'manual'`), plus Jira endpoints enforce HTTPS and `*.atlassian.net` hostname pinning.
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/Cargo.lock`

- Bytes: 10300 | SHA-256: `36505dc11310a812ae0a5c137940d365d6bb8ce1ff413e6148bd337aba8f8c35`

````toml
# This file is automatically @generated by Cargo.
# It is not intended for manual editing.
version = 4

[[package]]
name = "alpha-deterministic-kernel"
version = "0.1.0"
dependencies = [
 "serde",
 "serde_json",
 "sha2",
 "tokio",
 "tracing",
]

[[package]]
name = "bitflags"
version = "2.13.2"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3ded4057c258ba199e2d26386d3af3780957ecaee6c4ef4041c6b4b8b97c0b06"

[[package]]
name = "block-buffer"
version = "0.10.4"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3078c7629b62d3f0439517fa394996acacc5cbc91c5a20d8c658e77abd503a71"
dependencies = [
 "generic-array",
]

[[package]]
name = "bytes"
version = "1.12.2"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "776dfebd015e2d8732c684a2c71003674ccb49457b539b9e82151ba38e96dd7c"

[[package]]
name = "cfg-if"
version = "1.0.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "4e7648175b45a9a48536d676f68d918270699102aa8dab5496df06904c914600"

[[package]]
name = "cpufeatures"
version = "0.2.17"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "59ed5838eebb26a2bb2e58f6d5b5316989ae9d08bab10e0e6d103e656d1b0280"
dependencies = [
 "libc",
]

[[package]]
name = "crypto-common"
version = "0.1.7"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "78c8292055d1c1df0cce5d180393dc8cce0abec0a7102adb6c7b1eef6016d60a"
dependencies = [
 "generic-array",
 "typenum",
]

[[package]]
name = "digest"
version = "0.10.7"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "9ed9a281f7bc9b7576e61468ba615a66a5c8cfdff42420a70aa82701a3b1e292"
dependencies = [
 "block-buffer",
 "crypto-common",
]

[[package]]
name = "errno"
version = "0.3.15"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "e35d6e78f4cebb90e51d543db8fe41528851d6deeef6ef21ebd4bfdc1e784776"
dependencies = [
 "libc",
 "windows-sys",
]

[[package]]
name = "generic-array"
version = "0.14.7"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "85649ca51fd72272d7821adaf274ad91c288277713d9c18820d8499a7ff69e9a"
dependencies = [
 "typenum",
 "version_check",
]

[[package]]
name = "itoa"
version = "1.0.19"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3bd1574e617a9a6c1f8f8181bd7e841e1f20e4277607ef28945765188d6284d4"

[[package]]
name = "libc"
version = "0.2.191"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "65cd87c9a6d60536580b316ad985726104730a5151c99845f2490428ef91240a"

[[package]]
name = "lock_api"
version = "0.4.14"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "224399e74b87b5f3557511d98dff8b14089b3dadafcab6bb93eab67d3aace965"
dependencies = [
 "scopeguard",
]

[[package]]
name = "memchr"
version = "2.8.3"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "cf8baf1c55e62ffcace7a9f06f4bd9cd3f0c4beb022d3b367256b91b87513d98"

[[package]]
name = "mio"
version = "1.2.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "20521a903f02b0a573cd6840e9d0a5a0cc043d361fe924092cd70f8556cc9c4a"
dependencies = [
 "libc",
 "wasi",
 "windows-sys",
]

[[package]]
name = "once_cell"
version = "1.21.4"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "9f7c3e4beb33f85d45ae3e3a1792185706c8e16d043238c593331cc7cd313b50"

[[package]]
name = "parking_lot"
version = "0.12.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "93857453250e3077bd71ff98b6a65ea6621a19bb0f559a85248955ac12c45a1a"
dependencies = [
 "lock_api",
 "parking_lot_core",
]

[[package]]
name = "parking_lot_core"
version = "0.9.12"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "2621685985a2ebf1c516881c026032ac7deafcda1a2c9b7850dc81e3dfcb64c1"
dependencies = [
 "cfg-if",
 "libc",
 "redox_syscall",
 "smallvec",
 "windows-link",
]

[[package]]
name = "pin-project-lite"
version = "0.2.19"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "f120c8d5021b34abd2f2ffd7ee96687cbcd6c54a3e68d86b6169f4a5cd480ffe"

[[package]]
name = "proc-macro2"
version = "1.0.107"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "985e7ec9bb745e6ce6535b544d84d6cd6f7ad8bd711c398938ae983b91a766d9"
dependencies = [
 "unicode-ident",
]

[[package]]
name = "quote"
version = "1.0.47"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "1fbf4db142a473a8d80c26bbf18454ed458bf8d26c8219c331daecfdbd079001"
dependencies = [
 "proc-macro2",
]

[[package]]
name = "redox_syscall"
version = "0.5.18"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "ed2bf2547551a7053d6fdfafda3f938979645c44812fbfcda098faae3f1a362d"
dependencies = [
 "bitflags",
]

[[package]]
name = "scopeguard"
version = "1.2.0"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "94143f37725109f92c262ed2cf5e59bce7498c01bcc1502d7b9afe439a4e9f49"

[[package]]
name = "serde"
version = "1.0.229"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "4148590afebada386688f18773da617792bf2ef03ffc1e4cbd2b1d45b023e0ba"
dependencies = [
 "serde_core",
 "serde_derive",
]

[[package]]
name = "serde_core"
version = "1.0.229"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "67dca2c9c51e58a4791a4b1ed58308b39c64224d349a935ab5039aa360942a48"
dependencies = [
 "serde_derive",
]

[[package]]
name = "serde_derive"
version = "1.0.229"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "e7a5d71263a5a7d47b41f6b3f06ba276f10cc18b0931f1799f710578e2309348"
dependencies = [
 "proc-macro2",
 "quote",
 "syn 3.0.10",
]

[[package]]
name = "serde_json"
version = "1.0.154"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "e7e9cc8b1b85264074fbcc02a88680c4096b1e47df8f739dceb03bf482f04bd6"
dependencies = [
 "itoa",
 "memchr",
 "serde",
 "serde_core",
 "zmij",
]

[[package]]
name = "sha2"
version = "0.10.9"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "a7507d819769d01a365ab707794a4084392c824f54a7a6a7862f8c3d0892b283"
dependencies = [
 "cfg-if",
 "cpufeatures",
 "digest",
]

[[package]]
name = "signal-hook-registry"
version = "1.4.8"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "c4db69cba1110affc0e9f7bcd48bbf87b3f4fc7c61fc9155afd4c469eb3d6c1b"
dependencies = [
 "errno",
 "libc",
]

[[package]]
name = "smallvec"
version = "1.16.6"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3244542535d5de959d90ec55d1b5ff0fd2bb7b1310223907d5f11932847f7b59"

[[package]]
name = "socket2"
version = "0.6.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "c3d1e2c7f27f8d4cb10542a02c49005dbd6e93095799d6f3be745fae9f8fedd4"
dependencies = [
 "libc",
 "windows-sys",
]

[[package]]
name = "syn"
version = "2.0.119"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "872831b642d1a07999a962a351ed35b955ea2cfc8f3862091e2a240a84f17297"
dependencies = [
 "proc-macro2",
 "quote",
 "unicode-ident",
]

[[package]]
name = "syn"
version = "3.0.10"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "4ae9ccbea3a7b0b09443036490c8f34a8b1b760fd345e5c0dae0aac718faea79"
dependencies = [
 "proc-macro2",
 "quote",
 "unicode-ident",
]

[[package]]
name = "tokio"
version = "1.54.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "b52fd3255258d26fac7264ab5a76b53c13367136dc011d3d6ad4f8ed070396a3"
dependencies = [
 "bytes",
 "libc",
 "mio",
 "parking_lot",
 "pin-project-lite",
 "signal-hook-registry",
 "socket2",
 "tokio-macros",
 "windows-sys",
]

[[package]]
name = "tokio-macros"
version = "2.7.2"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "78773a2a397f451582ce068015985c33193cf6dea8b74d2a639fe457b2f07b0e"
dependencies = [
 "proc-macro2",
 "quote",
 "syn 3.0.10",
]

[[package]]
name = "tracing"
version = "0.1.44"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "63e71662fa4b2a2c3a26f570f037eb95bb1f85397f3cd8076caed2f026a6d100"
dependencies = [
 "pin-project-lite",
 "tracing-attributes",
 "tracing-core",
]

[[package]]
name = "tracing-attributes"
version = "0.1.31"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "7490cfa5ec963746568740651ac6781f701c9c5ea257c58e057f3ba8cf69e8da"
dependencies = [
 "proc-macro2",
 "quote",
 "syn 2.0.119",
]

[[package]]
name = "tracing-core"
version = "0.1.36"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "db97caf9d906fbde555dd62fa95ddba9eecfd14cb388e4f491a66d74cd5fb79a"
dependencies = [
 "once_cell",
]

[[package]]
name = "typenum"
version = "1.20.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "b6f5e870be6c3b371b77fe0ee0bafb859fa4964b4404c27de1d380043c4dda20"

[[package]]
name = "unicode-ident"
version = "1.0.27"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "a2c754d6c33795a1c324727428e5a7dedb5b06195f9890bdbcba760d3e246563"

[[package]]
name = "version_check"
version = "0.9.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "0b928f33d975fc6ad9f86c8f283853ad26bdd5b10b7f1542aa2fa15e2289105a"

[[package]]
name = "wasi"
version = "0.11.1+wasi-snapshot-preview1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "ccf3ec651a847eb01de73ccad15eb7d99f80485de043efb2f370cd654f4ea44b"

[[package]]
name = "windows-link"
version = "0.2.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "f0805222e57f7521d6a62e36fa9163bc891acd422f971defe97d64e70d0a4fe5"

[[package]]
name = "windows-sys"
version = "0.61.2"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "ae137229bcbd6cdf0f7b80a31df61766145077ddf49416a728b02cb3921ff3fc"
dependencies = [
 "windows-link",
]

[[package]]
name = "zmij"
version = "1.0.23"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "29666d0abbfad1e3dc4dcf6144730dd3a3ab225bbbdac83319345b1b44ccfc1b"
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/Cargo.toml`

- Bytes: 542 | SHA-256: `2b8c7b20519f951f5550f47489ea3bd2fbafe18ac61575b4a84708595e64d356`

````toml
[package]
name = "alpha-deterministic-kernel"
version = "0.1.0"
edition = "2021"
description = "Tier 03 Alpha Deterministic Kernel for LiquidOS ONE: loopback IPC (127.0.0.1:17373), bounded 16MB framing, 64-byte aligned SPSC ring buffer, SO_PEERCRED identity, and hash-chained audit ledger"
license = "Apache-2.0"

[lib]
name = "alpha_deterministic_kernel"
path = "src/lib.rs"

[dependencies]
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
tokio = { version = "1.40", features = ["full"] }
tracing = "0.1"
sha2 = "0.10"
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/audit/ledger.rs`

- Bytes: 5307 | SHA-256: `f58156961e210395cd73ba342a79c5ec109a4cad3a37caa5e864bde6889db01f`

````rust
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fmt;

/// 64-character zero genesis anchor per LIQ-LEDGER-CONTRACT-v1.0.
pub const GENESIS_HASH: &str =
    "0000000000000000000000000000000000000000000000000000000000000000";

/// Single hash-chained audit ledger entry.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AuditEntry {
    pub seq: u64,
    pub timestamp_ms: u64,
    pub prev_hash: String,
    pub payload_json: String,
    pub hash: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LedgerError {
    SequenceMismatch { expected: u64, actual: u64 },
    PrevHashMismatch { seq: u64, expected: String, actual: String },
    DigestMismatch { seq: u64, expected: String, actual: String },
    Serialization(String),
}

impl fmt::Display for LedgerError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            LedgerError::SequenceMismatch { expected, actual } => write!(
                f,
                "Audit sequence mismatch: expected {}, observed {}",
                expected, actual
            ),
            LedgerError::PrevHashMismatch {
                seq,
                expected,
                actual,
            } => write!(
                f,
                "Audit prev_hash break at seq {}: expected {}, observed {}",
                seq, expected, actual
            ),
            LedgerError::DigestMismatch {
                seq,
                expected,
                actual,
            } => write!(
                f,
                "Audit digest tamper detected at seq {}: expected {}, observed {}",
                seq, expected, actual
            ),
            LedgerError::Serialization(msg) => write!(f, "Audit serialization error: {}", msg),
        }
    }
}

impl std::error::Error for LedgerError {}

/// Append-only SHA-256 hash-chained audit ledger.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct AuditLedger {
    entries: Vec<AuditEntry>,
}

impl AuditLedger {
    pub fn new() -> Self {
        Self {
            entries: Vec::new(),
        }
    }

    pub fn len(&self) -> usize {
        self.entries.len()
    }

    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    pub fn entries(&self) -> &[AuditEntry] {
        &self.entries
    }

    pub fn tip_hash(&self) -> &str {
        self.entries
            .last()
            .map(|e| e.hash.as_str())
            .unwrap_or(GENESIS_HASH)
    }

    /// Computes `SHA-256(seq || timestamp_ms || prev_hash || payload_json)`.
    pub fn compute_entry_hash(
        seq: u64,
        timestamp_ms: u64,
        prev_hash: &str,
        payload_json: &str,
    ) -> String {
        let mut hasher = Sha256::new();
        hasher.update(seq.to_string().as_bytes());
        hasher.update(b"|");
        hasher.update(timestamp_ms.to_string().as_bytes());
        hasher.update(b"|");
        hasher.update(prev_hash.as_bytes());
        hasher.update(b"|");
        hasher.update(payload_json.as_bytes());
        let digest = hasher.finalize();
        digest.iter().map(|b| format!("{:02x}", b)).collect()
    }

    /// Appends a new serializable event payload onto the hash chain.
    pub fn append<P: Serialize>(
        &mut self,
        timestamp_ms: u64,
        payload: &P,
    ) -> Result<&AuditEntry, LedgerError> {
        let payload_json =
            serde_json::to_string(payload).map_err(|e| LedgerError::Serialization(e.to_string()))?;
        let seq = (self.entries.len() as u64) + 1;
        let prev_hash = self.tip_hash().to_string();
        let hash = Self::compute_entry_hash(seq, timestamp_ms, &prev_hash, &payload_json);

        self.entries.push(AuditEntry {
            seq,
            timestamp_ms,
            prev_hash,
            payload_json,
            hash,
        });
        Ok(self.entries.last().expect("entry just pushed"))
    }

    /// Verifies genesis anchor, sequential indices, prev_hash continuity, and entry hashes.
    pub fn verify_chain(&self) -> Result<(), LedgerError> {
        let mut expected_prev = GENESIS_HASH.to_string();
        for (idx, entry) in self.entries.iter().enumerate() {
            let expected_seq = (idx as u64) + 1;
            if entry.seq != expected_seq {
                return Err(LedgerError::SequenceMismatch {
                    expected: expected_seq,
                    actual: entry.seq,
                });
            }
            if entry.prev_hash != expected_prev {
                return Err(LedgerError::PrevHashMismatch {
                    seq: entry.seq,
                    expected: expected_prev,
                    actual: entry.prev_hash.clone(),
                });
            }
            let recomputed = Self::compute_entry_hash(
                entry.seq,
                entry.timestamp_ms,
                &entry.prev_hash,
                &entry.payload_json,
            );
            if entry.hash != recomputed {
                return Err(LedgerError::DigestMismatch {
                    seq: entry.seq,
                    expected: recomputed,
                    actual: entry.hash.clone(),
                });
            }
            expected_prev = entry.hash.clone();
        }
        Ok(())
    }
}
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/audit/mod.rs`

- Bytes: 16 | SHA-256: `c2e2f2b5919a211734d06a1ed5121bae1b14b8955848fba183390bd6a59d82d6`

````rust
pub mod ledger;
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/daemon.rs`

- Bytes: 7919 | SHA-256: `5606dcfa207ea510d747461b75210e3599e8269fc9a49ca0dd8334a0ca54d223`

````rust
use crate::ipc::framing::{BoundedFrameParser, FrameError};
use crate::kernel::{KernelMode, KernelStatusSnapshot, LiquidKernel};
use crate::security::identity::constant_time_eq;
use serde::{Deserialize, Serialize};
use std::fmt;
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::net::{TcpListener, TcpStream};
use tracing::{error, info, warn};

/// Strict loopback IPC address for the Alpha Deterministic Kernel.
pub const DEFAULT_LOOPBACK_ADDR: &str = "127.0.0.1:17373";

#[derive(Debug)]
pub enum DaemonError {
    NonLoopbackBindRejected(SocketAddr),
    InvalidBindAddress(String),
    EmptyBearerSecret,
    Io(std::io::Error),
    Frame(FrameError),
}

impl fmt::Display for DaemonError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            DaemonError::NonLoopbackBindRejected(addr) => write!(
                f,
                "Refusing to bind IPC daemon to non-loopback address {}",
                addr
            ),
            DaemonError::InvalidBindAddress(s) => write!(f, "Invalid bind address: {}", s),
            DaemonError::EmptyBearerSecret => {
                write!(f, "Fail-closed guard: bearer_token cannot be empty")
            }
            DaemonError::Io(e) => write!(f, "Daemon I/O error: {}", e),
            DaemonError::Frame(e) => write!(f, "Daemon frame error: {}", e),
        }
    }
}

impl std::error::Error for DaemonError {}

impl From<std::io::Error> for DaemonError {
    fn from(e: std::io::Error) -> Self {
        DaemonError::Io(e)
    }
}

impl From<FrameError> for DaemonError {
    fn from(e: FrameError) -> Self {
        DaemonError::Frame(e)
    }
}

/// Wire request envelope transported inside bounded 16 MiB IPC frames.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum IpcCommand {
    Ping,
    Status,
    RecordEvent {
        action: String,
        actor: String,
        detail: String,
    },
    SetMode {
        mode: KernelMode,
        actor: String,
        reason: String,
    },
    VerifyLedger,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IpcEnvelope {
    pub bearer_token: String,
    pub command: IpcCommand,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IpcResponse {
    pub ok: bool,
    pub error: Option<String>,
    pub status: Option<KernelStatusSnapshot>,
    pub tip_hash: Option<String>,
}

/// Loopback IPC daemon hosting `LiquidKernel` on `127.0.0.1:17373`.
pub struct KernelDaemon {
    kernel: Arc<LiquidKernel>,
    parser: BoundedFrameParser,
}

impl KernelDaemon {
    pub fn new(kernel: Arc<LiquidKernel>) -> Self {
        Self {
            kernel,
            parser: BoundedFrameParser::default(),
        }
    }

    /// Validates that the configured socket address is strictly loopback and a non-empty
    /// Bearer token is provisioned, then binds the TCP listener.
    pub async fn bind_loopback(&self) -> Result<TcpListener, DaemonError> {
        if self.kernel.config().bearer_token.trim().is_empty() {
            return Err(DaemonError::EmptyBearerSecret);
        }

        let raw_addr = &self.kernel.config().loopback_addr;
        let addr: SocketAddr = raw_addr
            .parse()
            .map_err(|_| DaemonError::InvalidBindAddress(raw_addr.clone()))?;

        if !addr.ip().is_loopback() {
            return Err(DaemonError::NonLoopbackBindRejected(addr));
        }

        let listener = TcpListener::bind(addr).await?;
        info!(bind_addr = %addr, "KernelDaemon bound strictly to loopback interface");
        Ok(listener)
    }

    /// Runs the accept loop until a fatal listener error occurs.
    pub async fn serve(self: Arc<Self>) -> Result<(), DaemonError> {
        let listener = self.bind_loopback().await?;
        loop {
            let (stream, peer_addr) = listener.accept().await?;
            if !peer_addr.ip().is_loopback() {
                warn!(%peer_addr, "Dropped non-loopback peer connection");
                continue;
            }
            let daemon = Arc::clone(&self);
            tokio::spawn(async move {
                if let Err(err) = daemon.handle_connection(stream).await {
                    error!(%peer_addr, error = %err, "IPC connection closed with error");
                }
            });
        }
    }

    /// Handles a single bounded-frame request/response exchange on an accepted loopback stream.
    pub async fn handle_connection(&self, mut stream: TcpStream) -> Result<(), DaemonError> {
        let req: IpcEnvelope = self.parser.read_json(&mut stream).await?;
        let expected = self.kernel.config().bearer_token.as_bytes();

        if !constant_time_eq(req.bearer_token.as_bytes(), expected) {
            let denied = IpcResponse {
                ok: false,
                error: Some("ERR_UNAUTHORIZED_BEARER".to_string()),
                status: None,
                tip_hash: None,
            };
            self.parser.write_json(&mut stream, &denied).await?;
            return Ok(());
        }

        let response = match req.command {
            IpcCommand::Ping => IpcResponse {
                ok: true,
                error: None,
                status: None,
                tip_hash: Some(self.kernel.status_snapshot().tip_hash),
            },
            IpcCommand::Status => IpcResponse {
                ok: true,
                error: None,
                status: Some(self.kernel.status_snapshot()),
                tip_hash: None,
            },
            IpcCommand::RecordEvent {
                action,
                actor,
                detail,
            } => {
                if self.kernel.mode() == KernelMode::Lockdown {
                    IpcResponse {
                        ok: false,
                        error: Some("ERR_KERNEL_LOCKDOWN".to_string()),
                        status: None,
                        tip_hash: None,
                    }
                } else {
                    match self.kernel.record_event(&action, &actor, &detail) {
                        Ok(entry) => IpcResponse {
                            ok: true,
                            error: None,
                            status: None,
                            tip_hash: Some(entry.hash),
                        },
                        Err(e) => IpcResponse {
                            ok: false,
                            error: Some(e.to_string()),
                            status: None,
                            tip_hash: None,
                        },
                    }
                }
            }
            IpcCommand::SetMode {
                mode,
                actor,
                reason,
            } => match self.kernel.transition_mode(mode, &actor, &reason) {
                Ok(entry) => IpcResponse {
                    ok: true,
                    error: None,
                    status: Some(self.kernel.status_snapshot()),
                    tip_hash: Some(entry.hash),
                },
                Err(e) => IpcResponse {
                    ok: false,
                    error: Some(e.to_string()),
                    status: None,
                    tip_hash: None,
                },
            },
            IpcCommand::VerifyLedger => match self.kernel.verify_ledger() {
                Ok(()) => IpcResponse {
                    ok: true,
                    error: None,
                    status: Some(self.kernel.status_snapshot()),
                    tip_hash: None,
                },
                Err(e) => IpcResponse {
                    ok: false,
                    error: Some(e.to_string()),
                    status: Some(self.kernel.status_snapshot()),
                    tip_hash: None,
                },
            },
        };

        self.parser.write_json(&mut stream, &response).await?;
        Ok(())
    }
}
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/ipc/framing.rs`

- Bytes: 4525 | SHA-256: `e95aa3dd75f18e3b484628aa6554385c628f2017df80e77accf5ed741bc63fec`

````rust
use serde::de::DeserializeOwned;
use serde::Serialize;
use std::fmt;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};

/// Rigid 16 MiB frame ceiling per Liquid OS Sovereign Substrate specification.
pub const MAX_FRAME_SIZE: usize = 16 * 1024 * 1024;

/// Errors raised during bounded 4-byte length-prefixed frame parsing or serialization.
#[derive(Debug)]
pub enum FrameError {
    Io(std::io::Error),
    EmptyFrame,
    FrameTooLarge { declared_size: usize, max_size: usize },
    Json(serde_json::Error),
}

impl fmt::Display for FrameError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            FrameError::Io(err) => write!(f, "IPC frame I/O error: {}", err),
            FrameError::EmptyFrame => write!(f, "IPC frame length prefix is zero (empty frame rejected)"),
            FrameError::FrameTooLarge {
                declared_size,
                max_size,
            } => write!(
                f,
                "IPC frame size {} bytes exceeds MAX_FRAME_SIZE ({} bytes)",
                declared_size, max_size
            ),
            FrameError::Json(err) => write!(f, "IPC JSON codec error: {}", err),
        }
    }
}

impl std::error::Error for FrameError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            FrameError::Io(err) => Some(err),
            FrameError::Json(err) => Some(err),
            _ => None,
        }
    }
}

impl From<std::io::Error> for FrameError {
    fn from(err: std::io::Error) -> Self {
        FrameError::Io(err)
    }
}

impl From<serde_json::Error> for FrameError {
    fn from(err: serde_json::Error) -> Self {
        FrameError::Json(err)
    }
}

/// Bounded length-prefixed frame parser (`[4-byte BE u32 length][payload <= 16 MiB]`).
/// Rejects empty or oversized frames before allocating payload memory.
#[derive(Debug, Clone, Copy)]
pub struct BoundedFrameParser {
    max_frame_size: usize,
}

impl Default for BoundedFrameParser {
    fn default() -> Self {
        Self {
            max_frame_size: MAX_FRAME_SIZE,
        }
    }
}

impl BoundedFrameParser {
    pub fn new(max_frame_size: usize) -> Self {
        Self {
            max_frame_size: max_frame_size.min(MAX_FRAME_SIZE).max(1),
        }
    }

    pub fn max_frame_size(&self) -> usize {
        self.max_frame_size
    }

    /// Reads one length-prefixed frame from an async reader.
    pub async fn read_frame<R>(&self, reader: &mut R) -> Result<Vec<u8>, FrameError>
    where
        R: AsyncRead + Unpin,
    {
        let mut prefix = [0u8; 4];
        reader.read_exact(&mut prefix).await?;
        let declared_size = u32::from_be_bytes(prefix) as usize;

        if declared_size == 0 {
            return Err(FrameError::EmptyFrame);
        }
        if declared_size > self.max_frame_size {
            return Err(FrameError::FrameTooLarge {
                declared_size,
                max_size: self.max_frame_size,
            });
        }

        let mut buf = vec![0u8; declared_size];
        reader.read_exact(&mut buf).await?;
        Ok(buf)
    }

    /// Reads and deserializes a JSON payload inside a bounded frame.
    pub async fn read_json<R, T>(&self, reader: &mut R) -> Result<T, FrameError>
    where
        R: AsyncRead + Unpin,
        T: DeserializeOwned,
    {
        let raw = self.read_frame(reader).await?;
        Ok(serde_json::from_slice(&raw)?)
    }

    /// Writes a length-prefixed raw frame after validating the 16 MiB ceiling.
    pub async fn write_frame<W>(&self, writer: &mut W, payload: &[u8]) -> Result<(), FrameError>
    where
        W: AsyncWrite + Unpin,
    {
        let len = payload.len();
        if len == 0 {
            return Err(FrameError::EmptyFrame);
        }
        if len > self.max_frame_size {
            return Err(FrameError::FrameTooLarge {
                declared_size: len,
                max_size: self.max_frame_size,
            });
        }

        let prefix = (len as u32).to_be_bytes();
        writer.write_all(&prefix).await?;
        writer.write_all(payload).await?;
        writer.flush().await?;
        Ok(())
    }

    /// Serializes a value to JSON and transmits it inside a bounded frame.
    pub async fn write_json<W, T>(&self, writer: &mut W, value: &T) -> Result<(), FrameError>
    where
        W: AsyncWrite + Unpin,
        T: Serialize,
    {
        let encoded = serde_json::to_vec(value)?;
        self.write_frame(writer, &encoded).await
    }
}
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/ipc/mod.rs`

- Bytes: 36 | SHA-256: `f89ce93a90f2e4426a2f2a0a627471cc2df385ab5fce1b4687463676365b0a08`

````rust
pub mod framing;
pub mod spsc_ring;
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/ipc/spsc_ring.rs`

- Bytes: 5869 | SHA-256: `59eb44d1e1aa1fa43bbb5e9c44aaac7f2e739eb0fc1ee158bb4ce803aa2e7c01`

````rust
use std::cell::UnsafeCell;
use std::mem::MaybeUninit;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Arc;

/// Cache-line padded wrapper preventing SMP false sharing across SPSC producer/consumer threads.
#[repr(align(64))]
#[derive(Debug)]
pub struct CachePadded<T>(pub T);

/// 64-byte cache-line aligned lock-free Single-Producer Single-Consumer (SPSC) ring buffer.
/// Capacity `CAP` must be a power of two strictly greater than 1. Usable capacity is `CAP - 1`.
pub struct SpscRingBuffer<T, const CAP: usize> {
    head: CachePadded<AtomicUsize>,
    tail: CachePadded<AtomicUsize>,
    producer_taken: AtomicBool,
    consumer_taken: AtomicBool,
    slots: [UnsafeCell<MaybeUninit<T>>; CAP],
}

// Safety: `SpscProducer` and `SpscConsumer` enforce single-producer / single-consumer access
// invariants with Acquire/Release atomic ordering on separate 64-byte aligned cache lines.
unsafe impl<T: Send, const CAP: usize> Send for SpscRingBuffer<T, CAP> {}
unsafe impl<T: Send, const CAP: usize> Sync for SpscRingBuffer<T, CAP> {}

impl<T, const CAP: usize> Default for SpscRingBuffer<T, CAP> {
    fn default() -> Self {
        Self::new()
    }
}

impl<T, const CAP: usize> SpscRingBuffer<T, CAP> {
    /// Allocates a new cache-line aligned ring buffer.
    /// Panics if `CAP <= 1` or `CAP` is not a power of two.
    pub fn new() -> Self {
        assert!(CAP > 1 && CAP.is_power_of_two(), "SPSC capacity must be a power of two > 1");
        Self {
            head: CachePadded(AtomicUsize::new(0)),
            tail: CachePadded(AtomicUsize::new(0)),
            producer_taken: AtomicBool::new(false),
            consumer_taken: AtomicBool::new(false),
            slots: std::array::from_fn(|_| UnsafeCell::new(MaybeUninit::uninit())),
        }
    }

    #[inline]
    pub const fn capacity(&self) -> usize {
        CAP - 1
    }

    #[inline]
    pub fn len(&self) -> usize {
        let head = self.head.0.load(Ordering::Acquire);
        let tail = self.tail.0.load(Ordering::Acquire);
        head.wrapping_sub(tail) & (CAP - 1)
    }

    #[inline]
    pub fn is_empty(&self) -> bool {
        self.head.0.load(Ordering::Acquire) == self.tail.0.load(Ordering::Acquire)
    }

    /// Splits a shared `Arc<SpscRingBuffer>` into unique `SpscProducer` and `SpscConsumer` handles.
    pub fn split(self: &Arc<Self>) -> Option<(SpscProducer<T, CAP>, SpscConsumer<T, CAP>)> {
        if self.producer_taken.swap(true, Ordering::AcqRel) {
            return None;
        }
        if self.consumer_taken.swap(true, Ordering::AcqRel) {
            self.producer_taken.store(false, Ordering::Release);
            return None;
        }
        Some((
            SpscProducer {
                ring: Arc::clone(self),
            },
            SpscConsumer {
                ring: Arc::clone(self),
            },
        ))
    }

    #[inline]
    fn mask(idx: usize) -> usize {
        idx & (CAP - 1)
    }

    /// Internal single-producer push. Callers must uphold the single-producer invariant.
    unsafe fn push_unchecked(&self, value: T) -> Result<(), T> {
        let head = self.head.0.load(Ordering::Relaxed);
        let next_head = Self::mask(head + 1);
        let tail = self.tail.0.load(Ordering::Acquire);

        if next_head == tail {
            return Err(value);
        }

        unsafe {
            (*self.slots[head].get()).write(value);
        }
        self.head.0.store(next_head, Ordering::Release);
        Ok(())
    }

    /// Internal single-consumer pop. Callers must uphold the single-consumer invariant.
    unsafe fn pop_unchecked(&self) -> Option<T> {
        let tail = self.tail.0.load(Ordering::Relaxed);
        let head = self.head.0.load(Ordering::Acquire);

        if tail == head {
            return None;
        }

        let value = unsafe { (*self.slots[tail].get()).assume_init_read() };
        self.tail.0.store(Self::mask(tail + 1), Ordering::Release);
        Some(value)
    }
}

impl<T, const CAP: usize> Drop for SpscRingBuffer<T, CAP> {
    fn drop(&mut self) {
        let mut tail = *self.tail.0.get_mut();
        let head = *self.head.0.get_mut();
        while tail != head {
            unsafe {
                (*self.slots[tail].get()).assume_init_drop();
            }
            tail = Self::mask(tail + 1);
        }
    }
}

/// Unique single-producer endpoint for `SpscRingBuffer`.
pub struct SpscProducer<T, const CAP: usize> {
    ring: Arc<SpscRingBuffer<T, CAP>>,
}

impl<T, const CAP: usize> SpscProducer<T, CAP> {
    #[inline]
    pub fn try_push(&mut self, value: T) -> Result<(), T> {
        // Safety: `SpscProducer` is uniquely owned; only one producer exists for this ring.
        unsafe { self.ring.push_unchecked(value) }
    }

    #[inline]
    pub fn len(&self) -> usize {
        self.ring.len()
    }

    #[inline]
    pub fn is_empty(&self) -> bool {
        self.ring.is_empty()
    }
}

/// Unique single-consumer endpoint for `SpscRingBuffer`.
pub struct SpscConsumer<T, const CAP: usize> {
    ring: Arc<SpscRingBuffer<T, CAP>>,
}

impl<T, const CAP: usize> SpscConsumer<T, CAP> {
    #[inline]
    pub fn try_pop(&mut self) -> Option<T> {
        // Safety: `SpscConsumer` is uniquely owned; only one consumer exists for this ring.
        unsafe { self.ring.pop_unchecked() }
    }

    #[inline]
    pub fn len(&self) -> usize {
        self.ring.len()
    }

    #[inline]
    pub fn is_empty(&self) -> bool {
        self.ring.is_empty()
    }
}

/// Convenience factory constructing a cache-line aligned SPSC channel pair.
pub struct SpscChannel;

impl SpscChannel {
    pub fn bounded<T, const CAP: usize>() -> (SpscProducer<T, CAP>, SpscConsumer<T, CAP>) {
        let ring = Arc::new(SpscRingBuffer::<T, CAP>::new());
        ring.split().expect("freshly allocated SPSC ring can always be split")
    }
}
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/kernel.rs`

- Bytes: 6161 | SHA-256: `a3f160303605b66ad92e484a8aa78c8f0844ed5ebb0ee5edb91a791e9d2a3d85`

````rust
use crate::audit::ledger::{AuditEntry, AuditLedger, LedgerError};
use crate::ipc::spsc_ring::{SpscChannel, SpscConsumer, SpscProducer};
use crate::security::identity::{DeviceIdentity, DEFAULT_AUTHORIZED_UID};
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use tracing::{error, info, warn};

/// GLOBAL-MODE-001 kernel operational fencing states.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum KernelMode {
    Active,
    Restricted,
    Lockdown,
}

/// Static configuration for `LiquidKernel`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KernelConfig {
    pub loopback_addr: String,
    pub authorized_uid: u32,
    pub bearer_token: String,
}

impl Default for KernelConfig {
    fn default() -> Self {
        Self {
            loopback_addr: crate::daemon::DEFAULT_LOOPBACK_ADDR.to_string(),
            authorized_uid: DEFAULT_AUTHORIZED_UID,
            bearer_token: String::new(),
        }
    }
}

/// Telemetry/audit event dispatched through the 64-byte aligned SPSC ring buffer.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KernelEvent {
    pub action: String,
    pub actor: String,
    pub detail: String,
    pub timestamp_ms: u64,
}

/// Public read-only status snapshot returned by the IPC daemon.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KernelStatusSnapshot {
    pub mode: KernelMode,
    pub identity: DeviceIdentity,
    pub ledger_len: usize,
    pub tip_hash: String,
    pub ledger_valid: bool,
}

/// Deterministic kernel state container coordinating identity, fencing mode,
/// hash-chained audit ledger, and SPSC event dispatch.
pub struct LiquidKernel {
    config: KernelConfig,
    identity: DeviceIdentity,
    mode: Mutex<KernelMode>,
    ledger: Mutex<AuditLedger>,
    event_tx: Mutex<SpscProducer<KernelEvent, 1024>>,
    event_rx: Mutex<Option<SpscConsumer<KernelEvent, 1024>>>,
}

impl LiquidKernel {
    pub fn new(config: KernelConfig, identity: DeviceIdentity) -> Arc<Self> {
        let (tx, rx) = SpscChannel::bounded::<KernelEvent, 1024>();
        let mut ledger = AuditLedger::new();
        let boot_event = KernelEvent {
            action: "kernel_boot".to_string(),
            actor: identity.device_id.clone(),
            detail: format!("loopback={} uid={}", config.loopback_addr, config.authorized_uid),
            timestamp_ms: now_ms(),
        };
        if let Err(err) = ledger.append(boot_event.timestamp_ms, &boot_event) {
            error!("Failed to record kernel_boot entry: {}", err);
        }

        info!(
            device_id = %identity.device_id,
            uid = identity.uid,
            "Initialized LiquidKernel"
        );

        Arc::new(Self {
            config,
            identity,
            mode: Mutex::new(KernelMode::Active),
            ledger: Mutex::new(ledger),
            event_tx: Mutex::new(tx),
            event_rx: Mutex::new(Some(rx)),
        })
    }

    pub fn config(&self) -> &KernelConfig {
        &self.config
    }

    pub fn identity(&self) -> &DeviceIdentity {
        &self.identity
    }

    pub fn mode(&self) -> KernelMode {
        *self.mode.lock().expect("mode mutex poisoned")
    }

    /// Takes ownership of the single-consumer SPSC event receiver once.
    pub fn take_event_consumer(&self) -> Option<SpscConsumer<KernelEvent, 1024>> {
        self.event_rx.lock().expect("event_rx mutex poisoned").take()
    }

    /// Transitions `GLOBAL-MODE-001` state and appends a ledger record.
    pub fn transition_mode(&self, next_mode: KernelMode, actor: &str, reason: &str) -> Result<AuditEntry, LedgerError> {
        {
            let mut mode = self.mode.lock().expect("mode mutex poisoned");
            *mode = next_mode;
        }
        warn!(?next_mode, actor, reason, "Kernel mode transition");
        self.record_event("mode_transition", actor, &format!("{:?}: {}", next_mode, reason))
    }

    /// Appends a payload to the hash-chained audit ledger and enqueues it onto the SPSC ring.
    pub fn record_event(
        &self,
        action: &str,
        actor: &str,
        detail: &str,
    ) -> Result<AuditEntry, LedgerError> {
        let event = KernelEvent {
            action: action.to_string(),
            actor: actor.to_string(),
            detail: detail.to_string(),
            timestamp_ms: now_ms(),
        };

        let entry = {
            let mut ledger = self.ledger.lock().expect("ledger mutex poisoned");
            ledger.append(event.timestamp_ms, &event)?.clone()
        };

        if let Ok(mut tx) = self.event_tx.lock() {
            if tx.try_push(event).is_err() {
                warn!("SPSC event ring full; audit entry {} persisted to ledger only", entry.seq);
            }
        }

        Ok(entry)
    }

    /// Verifies the full hash chain; triggers fail-closed Lockdown on tampering.
    pub fn verify_ledger(&self) -> Result<(), LedgerError> {
        let check = {
            let ledger = self.ledger.lock().expect("ledger mutex poisoned");
            ledger.verify_chain()
        };
        if check.is_err() {
            let mut mode = self.mode.lock().expect("mode mutex poisoned");
            *mode = KernelMode::Lockdown;
            error!("Audit ledger verification failed; entering fail-closed LOCKDOWN");
        }
        check
    }

    pub fn status_snapshot(&self) -> KernelStatusSnapshot {
        let ledger = self.ledger.lock().expect("ledger mutex poisoned");
        let ledger_valid = ledger.verify_chain().is_ok();
        let mode = if ledger_valid {
            *self.mode.lock().expect("mode mutex poisoned")
        } else {
            KernelMode::Lockdown
        };
        KernelStatusSnapshot {
            mode,
            identity: self.identity.clone(),
            ledger_len: ledger.len(),
            tip_hash: ledger.tip_hash().to_string(),
            ledger_valid,
        }
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/lib.rs`

- Bytes: 642 | SHA-256: `3269845a0fbabb78ccedbcea834b5970be7127acc7e6fbc9eca52951571f342f`

````rust
pub mod audit;
pub mod daemon;
pub mod ipc;
pub mod kernel;
pub mod security;

pub use audit::ledger::{AuditEntry, AuditLedger, LedgerError, GENESIS_HASH};
pub use daemon::{
    DaemonError, IpcCommand, IpcEnvelope, IpcResponse, KernelDaemon, DEFAULT_LOOPBACK_ADDR,
};
pub use ipc::framing::{BoundedFrameParser, FrameError, MAX_FRAME_SIZE};
pub use ipc::spsc_ring::{SpscChannel, SpscConsumer, SpscProducer, SpscRingBuffer};
pub use kernel::{KernelConfig, KernelEvent, KernelMode, KernelStatusSnapshot, LiquidKernel};
pub use security::identity::{
    constant_time_eq, DeviceIdentity, IdentityError, PeerCredGuard, DEFAULT_AUTHORIZED_UID,
};
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/security/identity.rs`

- Bytes: 4894 | SHA-256: `58e15b75d9f280942784fba8a79bed273d085aa509f575b14f9571ebd7aa191d`

````rust
use serde::{Deserialize, Serialize};
use std::fmt;
use tokio::net::UnixStream;

/// Authorized non-root UID boundary per LOS-CAP-REG-001 (`UID_peer = 1000`).
pub const DEFAULT_AUTHORIZED_UID: u32 = 1000;

/// Kernel-anchored identity descriptor for the local node / hardware enclave.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DeviceIdentity {
    pub device_id: String,
    pub uid: u32,
    pub gid: u32,
    pub pid: Option<i32>,
    pub public_key_hex: String,
    pub anchor_kind: String,
}

impl DeviceIdentity {
    pub fn new_local(
        device_id: impl Into<String>,
        uid: u32,
        gid: u32,
        public_key_hex: impl Into<String>,
    ) -> Self {
        Self {
            device_id: device_id.into(),
            uid,
            gid,
            pid: Some(std::process::id() as i32),
            public_key_hex: public_key_hex.into(),
            anchor_kind: if cfg!(target_os = "macos") {
                "secure_enclave".to_string()
            } else {
                "so_peercred".to_string()
            },
        }
    }
}

/// Errors emitted during kernel-anchored identity and credential verification.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum IdentityError {
    IoError(String),
    UnauthorizedUid { observed_uid: u32, expected_uid: u32 },
    RootPeerRejected,
    UnsupportedPlatform,
}

impl fmt::Display for IdentityError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            IdentityError::IoError(msg) => write!(f, "SO_PEERCRED retrieval failed: {}", msg),
            IdentityError::UnauthorizedUid {
                observed_uid,
                expected_uid,
            } => write!(
                f,
                "Peer UID {} rejected; expected authorized UID {}",
                observed_uid, expected_uid
            ),
            IdentityError::RootPeerRejected => {
                write!(f, "Root peer UID 0 rejected by non-root substrate boundary")
            }
            IdentityError::UnsupportedPlatform => {
                write!(f, "SO_PEERCRED is only supported on Unix domain sockets")
            }
        }
    }
}

impl std::error::Error for IdentityError {}

/// Enforces `SO_PEERCRED` (`ucred`) UID/GID/PID verification on Unix domain sockets
/// before any payload frame is parsed.
#[derive(Debug, Clone, Copy)]
pub struct PeerCredGuard {
    pub authorized_uid: u32,
    pub reject_root: bool,
}

impl Default for PeerCredGuard {
    fn default() -> Self {
        Self {
            authorized_uid: DEFAULT_AUTHORIZED_UID,
            reject_root: true,
        }
    }
}

impl PeerCredGuard {
    pub fn new(authorized_uid: u32) -> Self {
        Self {
            authorized_uid,
            reject_root: true,
        }
    }

    /// Verifies a raw `(uid, gid, pid)` credential tuple against policy invariants.
    pub fn verify_ucred(
        &self,
        uid: u32,
        gid: u32,
        pid: Option<i32>,
        device_id: impl Into<String>,
        public_key_hex: impl Into<String>,
    ) -> Result<DeviceIdentity, IdentityError> {
        if self.reject_root && uid == 0 {
            return Err(IdentityError::RootPeerRejected);
        }
        if uid != self.authorized_uid {
            return Err(IdentityError::UnauthorizedUid {
                observed_uid: uid,
                expected_uid: self.authorized_uid,
            });
        }
        Ok(DeviceIdentity {
            device_id: device_id.into(),
            uid,
            gid,
            pid,
            public_key_hex: public_key_hex.into(),
            anchor_kind: "so_peercred".to_string(),
        })
    }

    /// Extracts kernel-memory `ucred` from a `tokio::net::UnixStream` (`SOL_SOCKET` / `SO_PEERCRED`)
    /// and verifies the peer UID immediately at the transport boundary.
    #[cfg(unix)]
    pub fn verify_unix_stream(
        &self,
        stream: &UnixStream,
        device_id: impl Into<String>,
        public_key_hex: impl Into<String>,
    ) -> Result<DeviceIdentity, IdentityError> {
        let cred = stream
            .peer_cred()
            .map_err(|e| IdentityError::IoError(e.to_string()))?;
        self.verify_ucred(cred.uid(), cred.gid(), cred.pid(), device_id, public_key_hex)
    }

    #[cfg(not(unix))]
    pub fn verify_unix_stream(
        &self,
        _stream: &UnixStream,
        _device_id: impl Into<String>,
        _public_key_hex: impl Into<String>,
    ) -> Result<DeviceIdentity, IdentityError> {
        Err(IdentityError::UnsupportedPlatform)
    }
}

/// Constant-time byte-slice comparison for loopback Bearer tokens and secret digests.
#[inline]
pub fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/src/security/mod.rs`

- Bytes: 18 | SHA-256: `508f0506e962f3588fc2e213e27efb8087f5ed46e732b8e73d925ff969a45243`

````rust
pub mod identity;
````

---

## File: `03-ALPHA-DETERMINISTIC-KERNEL/tests/kernel_tests.rs`

- Bytes: 7511 | SHA-256: `44b766cd763c1e5bb0e9d8b0f87ed33d678374e1703be642ea32adac5766280b`

````rust
use alpha_deterministic_kernel::{
    constant_time_eq, AuditLedger, BoundedFrameParser, DaemonError, DeviceIdentity, FrameError,
    IdentityError, IpcCommand, IpcEnvelope, IpcResponse, KernelConfig, KernelDaemon, KernelMode,
    LedgerError, LiquidKernel, PeerCredGuard, SpscChannel, GENESIS_HASH, MAX_FRAME_SIZE,
};
use std::io::Cursor;
use std::sync::Arc;
use tokio::net::{TcpListener, TcpStream};

#[tokio::test]
async fn bounded_frame_parser_accepts_valid_and_rejects_empty_or_oversized() {
    let parser = BoundedFrameParser::default();
    assert_eq!(parser.max_frame_size(), MAX_FRAME_SIZE);

    // Valid JSON frame round-trip
    let mut wire = Vec::new();
    let payload = IpcEnvelope {
        bearer_token: "tok_test".to_string(),
        command: IpcCommand::Ping,
    };
    parser.write_json(&mut wire, &payload).await.expect("write frame");
    let decoded: IpcEnvelope = parser
        .read_json(&mut Cursor::new(&wire))
        .await
        .expect("read frame");
    assert_eq!(decoded.bearer_token, "tok_test");

    // Empty frame rejected
    let zero_prefix = 0u32.to_be_bytes();
    let empty_err = parser
        .read_frame(&mut Cursor::new(&zero_prefix))
        .await
        .expect_err("empty frame must error");
    assert!(matches!(empty_err, FrameError::EmptyFrame));

    // > 16 MiB frame rejected BEFORE allocation
    let too_big_prefix = ((MAX_FRAME_SIZE as u32) + 1).to_be_bytes();
    let big_err = parser
        .read_frame(&mut Cursor::new(&too_big_prefix))
        .await
        .expect_err("oversized frame must error");
    assert!(matches!(big_err, FrameError::FrameTooLarge { .. }));
}

#[test]
fn spsc_ring_enforces_fifo_capacity_and_64_byte_alignment() {
    assert_eq!(
        std::mem::align_of::<alpha_deterministic_kernel::ipc::spsc_ring::CachePadded<usize>>(),
        64
    );

    let (mut tx, mut rx) = SpscChannel::bounded::<u64, 4>();
    assert_eq!(tx.try_push(10), Ok(()));
    assert_eq!(tx.try_push(20), Ok(()));
    assert_eq!(tx.try_push(30), Ok(()));
    // Usable capacity is CAP - 1 = 3
    assert_eq!(tx.try_push(40), Err(40));

    assert_eq!(rx.try_pop(), Some(10));
    assert_eq!(rx.try_pop(), Some(20));
    assert_eq!(tx.try_push(40), Ok(()));
    assert_eq!(rx.try_pop(), Some(30));
    assert_eq!(rx.try_pop(), Some(40));
    assert_eq!(rx.try_pop(), None);
}

#[tokio::test]
async fn peer_cred_guard_and_constant_time_eq_enforce_identity() {
    assert!(constant_time_eq(b"secret_token", b"secret_token"));
    assert!(!constant_time_eq(b"secret_token", b"secret_tokEn"));
    assert!(!constant_time_eq(b"short", b"longer"));

    let guard = PeerCredGuard::default();
    assert_eq!(
        guard.verify_ucred(0, 0, Some(1), "dev", "aa"),
        Err(IdentityError::RootPeerRejected)
    );
    assert_eq!(
        guard.verify_ucred(2000, 2000, Some(2), "dev", "aa"),
        Err(IdentityError::UnauthorizedUid {
            observed_uid: 2000,
            expected_uid: 1000
        })
    );
    assert!(guard.verify_ucred(1000, 1000, Some(3), "dev", "aa").is_ok());

    #[cfg(unix)]
    {
        let (s1, _s2) = TcpStream::connect("127.0.0.1:0")
            .await
            .err()
            .map(|_| tokio::net::UnixStream::pair().expect("unix pair"))
            .unwrap();
        let cred = s1.peer_cred().expect("peer_cred");
        let dynamic_guard = PeerCredGuard::new(cred.uid());
        if cred.uid() == 0 {
            let mut non_root_guard = PeerCredGuard::new(0);
            non_root_guard.reject_root = false;
            assert!(non_root_guard.verify_unix_stream(&s1, "local", "00").is_ok());
        } else {
            assert!(dynamic_guard.verify_unix_stream(&s1, "local", "00").is_ok());
        }
    }
}

#[test]
fn audit_ledger_verifies_chain_and_detects_tampering() {
    let mut ledger = AuditLedger::new();
    assert_eq!(ledger.tip_hash(), GENESIS_HASH);

    ledger.append(100, &"boot").expect("append 1");
    ledger.append(200, &"event").expect("append 2");
    assert_eq!(ledger.len(), 2);
    assert!(ledger.verify_chain().is_ok());

    // Tamper via serialized clone
    let mut json = serde_json::to_value(&ledger).expect("to value");
    json["entries"][0]["payload_json"] = serde_json::Value::String("\"tampered\"".to_string());
    let tampered: AuditLedger = serde_json::from_value(json).expect("from value");
    assert!(matches!(
        tampered.verify_chain(),
        Err(LedgerError::DigestMismatch { seq: 1, .. })
    ));
}

#[tokio::test]
async fn daemon_rejects_non_loopback_and_handles_authenticated_loopback_ipc() {
    let id = DeviceIdentity::new_local("node-alpha", 1000, 1000, "aa".repeat(32));

    // Reject non-loopback bind
    let bad_kernel = LiquidKernel::new(
        KernelConfig {
            loopback_addr: "0.0.0.0:17373".to_string(),
            authorized_uid: 1000,
            bearer_token: "test-bearer-secret".to_string(),
        },
        id.clone(),
    );
    let bad_daemon = KernelDaemon::new(bad_kernel);
    assert!(matches!(
        bad_daemon.bind_loopback().await,
        Err(DaemonError::NonLoopbackBindRejected(_))
    ));

    // Reject empty bearer
    let empty_secret_kernel = LiquidKernel::new(
        KernelConfig {
            loopback_addr: "127.0.0.1:17373".to_string(),
            authorized_uid: 1000,
            bearer_token: "   ".to_string(),
        },
        id.clone(),
    );
    assert!(matches!(
        KernelDaemon::new(empty_secret_kernel).bind_loopback().await,
        Err(DaemonError::EmptyBearerSecret)
    ));

    // Live loopback round-trip on ephemeral 127.0.0.1:0
    let kernel = LiquidKernel::new(
        KernelConfig {
            loopback_addr: "127.0.0.1:0".to_string(),
            authorized_uid: 1000,
            bearer_token: "loopback-secret-17373".to_string(),
        },
        id,
    );
    let daemon = Arc::new(KernelDaemon::new(Arc::clone(&kernel)));
    let listener: TcpListener = daemon.bind_loopback().await.expect("bind loopback");
    let addr = listener.local_addr().unwrap();

    let server_daemon = Arc::clone(&daemon);
    let handle = tokio::spawn(async move {
        for _ in 0..2 {
            let (stream, _) = listener.accept().await.unwrap();
            server_daemon.handle_connection(stream).await.unwrap();
        }
    });

    let parser = BoundedFrameParser::default();

    // 1. Wrong bearer rejected
    let mut client1 = TcpStream::connect(addr).await.unwrap();
    parser
        .write_json(
            &mut client1,
            &IpcEnvelope {
                bearer_token: "wrong-token".to_string(),
                command: IpcCommand::Ping,
            },
        )
        .await
        .unwrap();
    let resp1: IpcResponse = parser.read_json(&mut client1).await.unwrap();
    assert!(!resp1.ok);
    assert_eq!(resp1.error.as_deref(), Some("ERR_UNAUTHORIZED_BEARER"));

    // 2. Valid bearer gets status
    let mut client2 = TcpStream::connect(addr).await.unwrap();
    parser
        .write_json(
            &mut client2,
            &IpcEnvelope {
                bearer_token: "loopback-secret-17373".to_string(),
                command: IpcCommand::Status,
            },
        )
        .await
        .unwrap();
    let resp2: IpcResponse = parser.read_json(&mut client2).await.unwrap();
    assert!(resp2.ok);
    let status = resp2.status.expect("status");
    assert_eq!(status.mode, KernelMode::Active);
    assert!(status.ledger_valid);
    assert_eq!(status.ledger_len, 1);

    handle.await.unwrap();
}
````

---

## File: `04-BETA-LIQUID-MERCURY-VAULT/Cargo.lock`

- Bytes: 15441 | SHA-256: `a71d97794afccce9d935970c46bd98087237a2909e324f8a314859a99d086a59`

````toml
# This file is automatically @generated by Cargo.
# It is not intended for manual editing.
version = 4

[[package]]
name = "ahash"
version = "0.8.15"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3019c0b8d883a8a17df3129e417ef463c087807d245e8881a31d583dee1c0519"
dependencies = [
 "cfg-if",
 "getrandom",
 "once_cell",
 "version_check",
 "zerocopy",
]

[[package]]
name = "beta-liquid-mercury-vault"
version = "0.1.0"
dependencies = [
 "rusqlite",
 "serde",
 "serde_json",
 "sha2",
 "tokio",
 "zeroize",
]

[[package]]
name = "bitflags"
version = "2.13.2"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3ded4057c258ba199e2d26386d3af3780957ecaee6c4ef4041c6b4b8b97c0b06"

[[package]]
name = "block-buffer"
version = "0.10.4"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3078c7629b62d3f0439517fa394996acacc5cbc91c5a20d8c658e77abd503a71"
dependencies = [
 "generic-array",
]

[[package]]
name = "bumpalo"
version = "3.20.4"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "87a0cf66fd1eb2fb7b822cb78370d82303750809bc6ba855f3f58e517d3238db"

[[package]]
name = "bytes"
version = "1.12.2"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "776dfebd015e2d8732c684a2c71003674ccb49457b539b9e82151ba38e96dd7c"

[[package]]
name = "cc"
version = "1.12.0"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "95e45cf2980b2d467be49a9ed942c9179b701063a7ca3d037de7ee9bd67f8d66"
dependencies = [
 "find-msvc-tools",
 "shlex",
]

[[package]]
name = "cfg-if"
version = "1.0.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "4e7648175b45a9a48536d676f68d918270699102aa8dab5496df06904c914600"

[[package]]
name = "cpufeatures"
version = "0.2.17"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "59ed5838eebb26a2bb2e58f6d5b5316989ae9d08bab10e0e6d103e656d1b0280"
dependencies = [
 "libc",
]

[[package]]
name = "crypto-common"
version = "0.1.7"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "78c8292055d1c1df0cce5d180393dc8cce0abec0a7102adb6c7b1eef6016d60a"
dependencies = [
 "generic-array",
 "typenum",
]

[[package]]
name = "digest"
version = "0.10.7"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "9ed9a281f7bc9b7576e61468ba615a66a5c8cfdff42420a70aa82701a3b1e292"
dependencies = [
 "block-buffer",
 "crypto-common",
]

[[package]]
name = "errno"
version = "0.3.15"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "e35d6e78f4cebb90e51d543db8fe41528851d6deeef6ef21ebd4bfdc1e784776"
dependencies = [
 "libc",
 "windows-sys",
]

[[package]]
name = "fallible-iterator"
version = "0.3.0"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "2acce4a10f12dc2fb14a218589d4f1f62ef011b2d0cc4b3cb1bba8e94da14649"

[[package]]
name = "fallible-streaming-iterator"
version = "0.1.9"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "7360491ce676a36bf9bb3c56c1aa791658183a54d2744120f27285738d90465a"

[[package]]
name = "find-msvc-tools"
version = "0.1.16"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3e44f110d1777dc6559a51e7d45083945ded4f1bf3305494350f693b6d20b9c8"

[[package]]
name = "generic-array"
version = "0.14.7"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "85649ca51fd72272d7821adaf274ad91c288277713d9c18820d8499a7ff69e9a"
dependencies = [
 "typenum",
 "version_check",
]

[[package]]
name = "getrandom"
version = "0.4.3"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "300e883d756b2e4ec94e02791f39b04b522276138852cfc41d9fb7e904106099"
dependencies = [
 "cfg-if",
 "js-sys",
 "libc",
 "r-efi",
 "wasm-bindgen",
]

[[package]]
name = "hashbrown"
version = "0.14.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "e5274423e17b7c9fc20b6e7e208532f9b19825d82dfd615708b70edd83df41f1"
dependencies = [
 "ahash",
]

[[package]]
name = "hashlink"
version = "0.9.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "6ba4ff7128dee98c7dc9794b6a411377e1404dba1c97deb8d1a55297bd25d8af"
dependencies = [
 "hashbrown",
]

[[package]]
name = "itoa"
version = "1.0.19"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3bd1574e617a9a6c1f8f8181bd7e841e1f20e4277607ef28945765188d6284d4"

[[package]]
name = "js-sys"
version = "0.3.107"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "8dc09d2154098bbf4ef54eab6b117a3c24cbbffe94046b16ee6d6d4510584d3a"
dependencies = [
 "cfg-if",
 "wasm-bindgen",
]

[[package]]
name = "libc"
version = "0.2.191"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "65cd87c9a6d60536580b316ad985726104730a5151c99845f2490428ef91240a"

[[package]]
name = "libsqlite3-sys"
version = "0.30.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "2e99fb7a497b1e3339bc746195567ed8d3e24945ecd636e3619d20b9de9e9149"
dependencies = [
 "cc",
 "pkg-config",
 "vcpkg",
]

[[package]]
name = "lock_api"
version = "0.4.14"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "224399e74b87b5f3557511d98dff8b14089b3dadafcab6bb93eab67d3aace965"
dependencies = [
 "scopeguard",
]

[[package]]
name = "memchr"
version = "2.8.3"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "cf8baf1c55e62ffcace7a9f06f4bd9cd3f0c4beb022d3b367256b91b87513d98"

[[package]]
name = "mio"
version = "1.2.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "20521a903f02b0a573cd6840e9d0a5a0cc043d361fe924092cd70f8556cc9c4a"
dependencies = [
 "libc",
 "wasi",
 "windows-sys",
]

[[package]]
name = "once_cell"
version = "1.21.4"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "9f7c3e4beb33f85d45ae3e3a1792185706c8e16d043238c593331cc7cd313b50"

[[package]]
name = "parking_lot"
version = "0.12.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "93857453250e3077bd71ff98b6a65ea6621a19bb0f559a85248955ac12c45a1a"
dependencies = [
 "lock_api",
 "parking_lot_core",
]

[[package]]
name = "parking_lot_core"
version = "0.9.12"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "2621685985a2ebf1c516881c026032ac7deafcda1a2c9b7850dc81e3dfcb64c1"
dependencies = [
 "cfg-if",
 "libc",
 "redox_syscall",
 "smallvec",
 "windows-link",
]

[[package]]
name = "pin-project-lite"
version = "0.2.19"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "f120c8d5021b34abd2f2ffd7ee96687cbcd6c54a3e68d86b6169f4a5cd480ffe"

[[package]]
name = "pkg-config"
version = "0.3.34"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "f6b464fbc74e149a392436b17d523f769e057cb6877f6a5c4618bc6f11800548"

[[package]]
name = "proc-macro2"
version = "1.0.107"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "985e7ec9bb745e6ce6535b544d84d6cd6f7ad8bd711c398938ae983b91a766d9"
dependencies = [
 "unicode-ident",
]

[[package]]
name = "quote"
version = "1.0.47"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "1fbf4db142a473a8d80c26bbf18454ed458bf8d26c8219c331daecfdbd079001"
dependencies = [
 "proc-macro2",
]

[[package]]
name = "r-efi"
version = "6.0.0"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "f8dcc9c7d52a811697d2151c701e0d08956f92b0e24136cf4cf27b57a6a0d9bf"

[[package]]
name = "redox_syscall"
version = "0.5.18"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "ed2bf2547551a7053d6fdfafda3f938979645c44812fbfcda098faae3f1a362d"
dependencies = [
 "bitflags",
]

[[package]]
name = "rusqlite"
version = "0.32.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "7753b721174eb8ff87a9a0e799e2d7bc3749323e773db92e0984debb00019d6e"
dependencies = [
 "bitflags",
 "fallible-iterator",
 "fallible-streaming-iterator",
 "hashlink",
 "libsqlite3-sys",
 "smallvec",
]

[[package]]
name = "rustversion"
version = "1.0.23"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "cf54715a573b99ac80df0bc206da022bcd442c974952c7b9720069370852e21f"

[[package]]
name = "scopeguard"
version = "1.2.0"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "94143f37725109f92c262ed2cf5e59bce7498c01bcc1502d7b9afe439a4e9f49"

[[package]]
name = "serde"
version = "1.0.229"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "4148590afebada386688f18773da617792bf2ef03ffc1e4cbd2b1d45b023e0ba"
dependencies = [
 "serde_core",
 "serde_derive",
]

[[package]]
name = "serde_core"
version = "1.0.229"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "67dca2c9c51e58a4791a4b1ed58308b39c64224d349a935ab5039aa360942a48"
dependencies = [
 "serde_derive",
]

[[package]]
name = "serde_derive"
version = "1.0.229"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "e7a5d71263a5a7d47b41f6b3f06ba276f10cc18b0931f1799f710578e2309348"
dependencies = [
 "proc-macro2",
 "quote",
 "syn 3.0.10",
]

[[package]]
name = "serde_json"
version = "1.0.154"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "e7e9cc8b1b85264074fbcc02a88680c4096b1e47df8f739dceb03bf482f04bd6"
dependencies = [
 "itoa",
 "memchr",
 "serde",
 "serde_core",
 "zmij",
]

[[package]]
name = "sha2"
version = "0.10.9"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "a7507d819769d01a365ab707794a4084392c824f54a7a6a7862f8c3d0892b283"
dependencies = [
 "cfg-if",
 "cpufeatures",
 "digest",
]

[[package]]
name = "shlex"
version = "2.0.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "f8fadd59c855ef2080decdef8ff161eb6661b86933c9d82e5ba29dc602a55aba"

[[package]]
name = "signal-hook-registry"
version = "1.4.8"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "c4db69cba1110affc0e9f7bcd48bbf87b3f4fc7c61fc9155afd4c469eb3d6c1b"
dependencies = [
 "errno",
 "libc",
]

[[package]]
name = "smallvec"
version = "1.16.6"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3244542535d5de959d90ec55d1b5ff0fd2bb7b1310223907d5f11932847f7b59"

[[package]]
name = "socket2"
version = "0.6.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "c3d1e2c7f27f8d4cb10542a02c49005dbd6e93095799d6f3be745fae9f8fedd4"
dependencies = [
 "libc",
 "windows-sys",
]

[[package]]
name = "syn"
version = "2.0.119"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "872831b642d1a07999a962a351ed35b955ea2cfc8f3862091e2a240a84f17297"
dependencies = [
 "proc-macro2",
 "quote",
 "unicode-ident",
]

[[package]]
name = "syn"
version = "3.0.10"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "4ae9ccbea3a7b0b09443036490c8f34a8b1b760fd345e5c0dae0aac718faea79"
dependencies = [
 "proc-macro2",
 "quote",
 "unicode-ident",
]

[[package]]
name = "tokio"
version = "1.54.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "b52fd3255258d26fac7264ab5a76b53c13367136dc011d3d6ad4f8ed070396a3"
dependencies = [
 "bytes",
 "libc",
 "mio",
 "parking_lot",
 "pin-project-lite",
 "signal-hook-registry",
 "socket2",
 "tokio-macros",
 "windows-sys",
]

[[package]]
name = "tokio-macros"
version = "2.7.2"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "78773a2a397f451582ce068015985c33193cf6dea8b74d2a639fe457b2f07b0e"
dependencies = [
 "proc-macro2",
 "quote",
 "syn 3.0.10",
]

[[package]]
name = "typenum"
version = "1.20.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "b6f5e870be6c3b371b77fe0ee0bafb859fa4964b4404c27de1d380043c4dda20"

[[package]]
name = "unicode-ident"
version = "1.0.27"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "a2c754d6c33795a1c324727428e5a7dedb5b06195f9890bdbcba760d3e246563"

[[package]]
name = "vcpkg"
version = "0.2.15"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "accd4ea62f7bb7a82fe23066fb0957d48ef677f6eeb8215f372f52e48bb32426"

[[package]]
name = "version_check"
version = "0.9.5"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "0b928f33d975fc6ad9f86c8f283853ad26bdd5b10b7f1542aa2fa15e2289105a"

[[package]]
name = "wasi"
version = "0.11.1+wasi-snapshot-preview1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "ccf3ec651a847eb01de73ccad15eb7d99f80485de043efb2f370cd654f4ea44b"

[[package]]
name = "wasm-bindgen"
version = "0.2.130"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "a0181c14ddd6c7b8b0b0132a5f1ea2f32be0d893cd3ea97b6e3b28886b8a3d1c"
dependencies = [
 "cfg-if",
 "rustversion",
 "wasm-bindgen-macro",
 "wasm-bindgen-shared",
]

[[package]]
name = "wasm-bindgen-macro"
version = "0.2.130"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "6e931a02a39abdbf66966fc35902b5ed58344750a70885bed4ebb3d8eaf28ed9"
dependencies = [
 "quote",
 "wasm-bindgen-macro-support",
]

[[package]]
name = "wasm-bindgen-macro-support"
version = "0.2.130"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "2ca4b54280e455bd831e33a6b8e734baf432fe63fbc35c42ac14ce67a043a53a"
dependencies = [
 "bumpalo",
 "proc-macro2",
 "quote",
 "syn 3.0.10",
 "wasm-bindgen-shared",
]

[[package]]
name = "wasm-bindgen-shared"
version = "0.2.130"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3b1f9c3798725016c6ee5f2f57869ec0831e8bbc0ab0310a86e787e97f41389e"
dependencies = [
 "unicode-ident",
]

[[package]]
name = "windows-link"
version = "0.2.1"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "f0805222e57f7521d6a62e36fa9163bc891acd422f971defe97d64e70d0a4fe5"

[[package]]
name = "windows-sys"
version = "0.61.2"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "ae137229bcbd6cdf0f7b80a31df61766145077ddf49416a728b02cb3921ff3fc"
dependencies = [
 "windows-link",
]

[[package]]
name = "zerocopy"
version = "0.8.66"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "cba8a86aee14fc8cc6c208af60854b3d4ab7185a9a369a12c648faa2716ff42a"
dependencies = [
 "zerocopy-derive",
]

[[package]]
name = "zerocopy-derive"
version = "0.8.66"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "f89bca3b96ceb3cfcb4572790402f977442270d252b9a8504ebc258760c55f94"
dependencies = [
 "proc-macro2",
 "quote",
 "syn 2.0.119",
]

[[package]]
name = "zeroize"
version = "1.9.2"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "85ccff8a4805aba1eaa4cd4afcd49f7557dd2cf5fd79ffc37f8959466effc5aa"
dependencies = [
 "zeroize_derive",
]

[[package]]
name = "zeroize_derive"
version = "1.5.0"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "3c50655cbb0fe3fc43170059e702f1ce5e19b84cec58dc87b037a09935c2f328"
dependencies = [
 "proc-macro2",
 "quote",
 "syn 2.0.119",
]

[[package]]
name = "zmij"
version = "1.0.23"
source = "registry+https://github.com/rust-lang/crates.io-index"
checksum = "29666d0abbfad1e3dc4dcf6144730dd3a3ab225bbbdac83319345b1b44ccfc1b"
````

---

## File: `04-BETA-LIQUID-MERCURY-VAULT/Cargo.toml`

- Bytes: 667 | SHA-256: `b6ae3fb8fa50ba8007323cd879092c5fe2d4b03b2ef3cdb949d4a043909d14dc`

````toml
[package]
name = "beta-liquid-mercury-vault"
version = "0.1.0"
edition = "2021"
description = "Tier 04 Beta Liquid Mercury Vault: WAL-mode SQLite pool, FTS5 BM25 indexing, hybrid RRF vector+lexical retrieval, zeroize envelope encryption, and Merkle provenance commitments"
license = "Apache-2.0"

[lib]
name = "beta_liquid_mercury_vault"
path = "src/lib.rs"

[features]
default = ["fts5"]
fts5 = []

[dependencies]
rusqlite = { version = "0.32", features = ["bundled", "hooks"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
sha2 = "0.10"
tokio = { version = "1.40", features = ["full"] }
zeroize = { version = "1.8", features = ["derive"] }
````

---

## File: `04-BETA-LIQUID-MERCURY-VAULT/databases/migrations/001_init.sql`

- Bytes: 3337 | SHA-256: `33bcd2353ef9e32474ff938fdf5e9c3dc252719ca0a9fd21f41ae4546b8726e3`

````sql
-- 001_init.sql
-- Tier 04 Beta Liquid Mercury Vault canonical schema
-- Covers: WAL metadata, vault documents, FTS5 virtual index, vector embeddings,
-- hash-chained audit log, sealed secret envelopes, and Merkle checkpoint metadata.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS vault_docs (
  id              INTEGER PRIMARY KEY,
  doc_id          TEXT    NOT NULL UNIQUE,
  title           TEXT    NOT NULL DEFAULT '',
  heading         TEXT    NOT NULL DEFAULT '',
  body            TEXT    NOT NULL DEFAULT '',
  source          TEXT,
  source_type     TEXT    NOT NULL DEFAULT 'workspace',
  content_sha256  TEXT    NOT NULL,
  created_at_utc  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at_utc  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vault_docs_source ON vault_docs(source);
CREATE INDEX IF NOT EXISTS idx_vault_docs_source_type ON vault_docs(source_type);

-- FTS5 external-content full-text index (bundled SQLite with FTS5 enabled)
CREATE VIRTUAL TABLE IF NOT EXISTS vault_fts USING fts5(
  title,
  heading,
  body,
  source UNINDEXED,
  content='vault_docs',
  content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS vault_docs_ai AFTER INSERT ON vault_docs BEGIN
  INSERT INTO vault_fts(rowid, title, heading, body, source)
  VALUES (new.id, new.title, new.heading, new.body, new.source);
END;

CREATE TRIGGER IF NOT EXISTS vault_docs_ad AFTER DELETE ON vault_docs BEGIN
  INSERT INTO vault_fts(vault_fts, rowid, title, heading, body, source)
  VALUES ('delete', old.id, old.title, old.heading, old.body, old.source);
END;

CREATE TRIGGER IF NOT EXISTS vault_docs_au AFTER UPDATE ON vault_docs BEGIN
  INSERT INTO vault_fts(vault_fts, rowid, title, heading, body, source)
  VALUES ('delete', old.id, old.title, old.heading, old.body, old.source);
  INSERT INTO vault_fts(rowid, title, heading, body, source)
  VALUES (new.id, new.title, new.heading, new.body, new.source);
END;

-- Vector embedding store for hybrid FTS5 + vector distance retrieval
CREATE TABLE IF NOT EXISTS vault_embeddings (
  doc_id     TEXT    PRIMARY KEY REFERENCES vault_docs(doc_id) ON DELETE CASCADE,
  model      TEXT    NOT NULL,
  dims       INTEGER NOT NULL,
  embedding  TEXT    NOT NULL, -- JSON float32 vector array
  updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Encrypted secret envelopes (plaintext never stored unsealed)
CREATE TABLE IF NOT EXISTS vault_secrets (
  secret_id       TEXT    PRIMARY KEY,
  key_id          TEXT    NOT NULL,
  nonce_hex       TEXT    NOT NULL,
  ciphertext_hex  TEXT    NOT NULL,
  mac_hex         TEXT    NOT NULL,
  created_at_utc  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Canonical hash-chained audit log anchored at 64-zero GENESIS_HASH
CREATE TABLE IF NOT EXISTS audit_log (
  seq           INTEGER PRIMARY KEY,
  timestamp_ms  INTEGER NOT NULL,
  prev_hash     TEXT    NOT NULL,
  payload_json  TEXT    NOT NULL,
  entry_hash    TEXT    NOT NULL UNIQUE
);

-- Checkpoint Merkle root commitments
CREATE TABLE IF NOT EXISTS checkpoint_metadata (
  checkpoint_id    TEXT    PRIMARY KEY,
  checkpoint_seq   INTEGER NOT NULL UNIQUE,
  merkle_root      TEXT    NOT NULL,
  record_count     INTEGER NOT NULL,
  audit_tip_hash   TEXT    NOT NULL,
  created_at_ms    INTEGER NOT NULL
);
````

---

## File: `04-BETA-LIQUID-MERCURY-VAULT/src/encryption/mod.rs`

- Bytes: 5804 | SHA-256: `49a0104ddefb89d4bf05ae564aea371f5d0ed79e60c2f73e1a77aa99b239adbf`

````rust
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fmt;
use zeroize::{Zeroize, ZeroizeOnDrop};

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum EncryptionError {
    InvalidNonce,
    AuthenticationFailed,
    HexDecodeError,
}

impl fmt::Display for EncryptionError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            EncryptionError::InvalidNonce => write!(f, "Envelope nonce must not be empty"),
            EncryptionError::AuthenticationFailed => {
                write!(f, "Envelope authentication MAC mismatch (tamper or wrong key)")
            }
            EncryptionError::HexDecodeError => write!(f, "Malformed hex encoding in envelope"),
        }
    }
}

impl std::error::Error for EncryptionError {}

/// Sensitive 32-byte key wrapper automatically scrubbed via `zeroize` on drop.
#[derive(Clone, Zeroize, ZeroizeOnDrop)]
pub struct SecretKeyMaterial {
    pub key_id: String,
    key_bytes: [u8; 32],
}

impl SecretKeyMaterial {
    pub fn from_raw(key_id: impl Into<String>, key_bytes: [u8; 32]) -> Self {
        Self {
            key_id: key_id.into(),
            key_bytes,
        }
    }

    pub fn derive_from_passphrase(key_id: impl Into<String>, passphrase: &mut String) -> Self {
        let mut hasher = Sha256::new();
        hasher.update(b"LIQUID_MERCURY_VAULT_KEY_V1:");
        hasher.update(passphrase.as_bytes());
        let digest = hasher.finalize();
        passphrase.zeroize();

        let mut key_bytes = [0u8; 32];
        key_bytes.copy_from_slice(&digest);
        Self {
            key_id: key_id.into(),
            key_bytes,
        }
    }

    pub fn key_bytes(&self) -> &[u8; 32] {
        &self.key_bytes
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EncryptedEnvelope {
    pub key_id: String,
    pub nonce_hex: String,
    pub ciphertext_hex: String,
    pub mac_hex: String,
}

/// Authenticated envelope encryption utility with explicit `zeroize` buffer scrubbing.
pub struct EnvelopeCipher;

impl EnvelopeCipher {
    /// Seals plaintext bytes using a domain-separated SHA-256 CTR keystream and keyed MAC.
    /// Scrubs temporary keystream and sensitive buffers with `zeroize` before returning.
    pub fn seal(
        key: &SecretKeyMaterial,
        nonce: &[u8],
        plaintext: &mut Vec<u8>,
    ) -> Result<EncryptedEnvelope, EncryptionError> {
        if nonce.is_empty() {
            return Err(EncryptionError::InvalidNonce);
        }

        let mut ciphertext = vec![0u8; plaintext.len()];
        let mut stream = derive_keystream(key.key_bytes(), nonce, plaintext.len());
        for i in 0..plaintext.len() {
            ciphertext[i] = plaintext[i] ^ stream[i];
        }
        stream.zeroize();
        plaintext.zeroize();

        let mac = compute_mac(key.key_bytes(), &key.key_id, nonce, &ciphertext);

        Ok(EncryptedEnvelope {
            key_id: key.key_id.clone(),
            nonce_hex: to_hex(nonce),
            ciphertext_hex: to_hex(&ciphertext),
            mac_hex: to_hex(&mac),
        })
    }

    /// Verifies envelope MAC in constant time and unseals plaintext.
    pub fn unseal(
        key: &SecretKeyMaterial,
        envelope: &EncryptedEnvelope,
    ) -> Result<Vec<u8>, EncryptionError> {
        let nonce = from_hex(&envelope.nonce_hex)?;
        let ciphertext = from_hex(&envelope.ciphertext_hex)?;
        let expected_mac = from_hex(&envelope.mac_hex)?;

        let computed_mac = compute_mac(key.key_bytes(), &envelope.key_id, &nonce, &ciphertext);
        if !constant_time_eq(&computed_mac, &expected_mac) {
            return Err(EncryptionError::AuthenticationFailed);
        }

        let mut stream = derive_keystream(key.key_bytes(), &nonce, ciphertext.len());
        let mut plaintext = vec![0u8; ciphertext.len()];
        for i in 0..ciphertext.len() {
            plaintext[i] = ciphertext[i] ^ stream[i];
        }
        stream.zeroize();
        Ok(plaintext)
    }
}

fn derive_keystream(key: &[u8; 32], nonce: &[u8], len: usize) -> Vec<u8> {
    let mut out = Vec::with_capacity(len);
    let mut counter: u64 = 0;
    while out.len() < len {
        let mut hasher = Sha256::new();
        hasher.update(b"VAULT_STREAM_V1:");
        hasher.update(key);
        hasher.update(nonce);
        hasher.update(counter.to_be_bytes());
        let block = hasher.finalize();
        let take = (len - out.len()).min(block.len());
        out.extend_from_slice(&block[..take]);
        counter += 1;
    }
    out
}

fn compute_mac(key: &[u8; 32], key_id: &str, nonce: &[u8], ciphertext: &[u8]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(b"VAULT_MAC_V1:");
    hasher.update(key);
    hasher.update(key_id.as_bytes());
    hasher.update(b"|");
    hasher.update(nonce);
    hasher.update(b"|");
    hasher.update(ciphertext);
    let digest = hasher.finalize();
    let mut mac = [0u8; 32];
    mac.copy_from_slice(&digest);
    mac
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn to_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{:02x}", b)).collect()
}

fn from_hex(s: &str) -> Result<Vec<u8>, EncryptionError> {
    if s.len() % 2 != 0 {
        return Err(EncryptionError::HexDecodeError);
    }
    let mut out = Vec::with_capacity(s.len() / 2);
    for chunk in s.as_bytes().chunks_exact(2) {
        let pair = std::str::from_utf8(chunk).map_err(|_| EncryptionError::HexDecodeError)?;
        let byte = u8::from_str_radix(pair, 16).map_err(|_| EncryptionError::HexDecodeError)?;
        out.push(byte);
    }
    Ok(out)
}
````

---

## File: `04-BETA-LIQUID-MERCURY-VAULT/src/indexing/mod.rs`

- Bytes: 6610 | SHA-256: `96c5852718766555ed78d615e0de455b2b526a8865e6bd62634f7c97fb77991c`

````rust
use crate::storage::{VaultPool, VaultStorageError};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fmt;

#[derive(Debug)]
pub enum IndexingError {
    Storage(VaultStorageError),
    Sqlite(rusqlite::Error),
    EmptyQuery,
}

impl fmt::Display for IndexingError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            IndexingError::Storage(e) => write!(f, "Indexing storage error: {}", e),
            IndexingError::Sqlite(e) => write!(f, "Indexing SQLite error: {}", e),
            IndexingError::EmptyQuery => write!(f, "FTS5 query contains no searchable tokens"),
        }
    }
}

impl std::error::Error for IndexingError {}

impl From<VaultStorageError> for IndexingError {
    fn from(err: VaultStorageError) -> Self {
        IndexingError::Storage(err)
    }
}

impl From<rusqlite::Error> for IndexingError {
    fn from(err: rusqlite::Error) -> Self {
        IndexingError::Sqlite(err)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultDocumentInput {
    pub doc_id: String,
    pub title: String,
    pub heading: String,
    pub body: String,
    pub source: Option<String>,
    pub source_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Bm25Hit {
    pub doc_id: String,
    pub title: String,
    pub heading: String,
    pub source: Option<String>,
    pub bm25_score: f64,
    pub snippet: String,
}

/// Parameterized FTS5 + BM25 query builder with weighted columns `(title, heading, body)`.
#[derive(Debug, Clone)]
pub struct Bm25Query {
    pub raw_query: String,
    pub title_weight: f64,
    pub heading_weight: f64,
    pub body_weight: f64,
    pub limit: usize,
}

impl Bm25Query {
    pub fn new(raw_query: impl Into<String>, limit: usize) -> Self {
        Self {
            raw_query: raw_query.into(),
            title_weight: 5.0,
            heading_weight: 2.5,
            body_weight: 1.0,
            limit: limit.clamp(1, 250),
        }
    }

    /// Normalizes free-text input into safe double-quoted FTS5 MATCH terms joined by OR/AND.
    pub fn build_match_expression(&self) -> Result<String, IndexingError> {
        let terms: Vec<String> = self
            .raw_query
            .split(|c: char| !c.is_alphanumeric() && c != '_' && c != '-')
            .map(str::trim)
            .filter(|t| !t.is_empty())
            .map(|t| format!("\"{}\"", t.replace('"', "\"\"")))
            .collect();

        if terms.is_empty() {
            return Err(IndexingError::EmptyQuery);
        }
        Ok(terms.join(" OR "))
    }

    pub fn build_sql(&self) -> &'static str {
        "
        SELECT
          d.doc_id,
          d.title,
          d.heading,
          d.source,
          bm25(vault_fts, ?2, ?3, ?4) AS score,
          snippet(vault_fts, 2, '[', ']', '...', 16) AS frag
        FROM vault_fts
        JOIN vault_docs d ON d.id = vault_fts.rowid
        WHERE vault_fts MATCH ?1
        ORDER BY score ASC
        LIMIT ?5
        "
    }
}

/// Manages FTS5 document ingestion and BM25 lexical queries over `VaultPool`.
pub struct Fts5IndexManager;

impl Fts5IndexManager {
    pub fn ensure_fts_table(conn: &Connection) -> Result<(), IndexingError> {
        conn.execute_batch(
            "
            CREATE VIRTUAL TABLE IF NOT EXISTS vault_fts USING fts5(
              title,
              heading,
              body,
              source UNINDEXED,
              content='vault_docs',
              content_rowid='id',
              tokenize='unicode61 remove_diacritics 2'
            );
            ",
        )?;
        Ok(())
    }

    pub async fn upsert_document(
        pool: &VaultPool,
        doc: VaultDocumentInput,
    ) -> Result<String, IndexingError> {
        let content_sha256 = compute_doc_digest(&doc);
        let sha_ret = content_sha256.clone();

        pool.with_writer(move |conn| {
            conn.execute(
                "
                INSERT INTO vault_docs (doc_id, title, heading, body, source, source_type, content_sha256)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
                ON CONFLICT(doc_id) DO UPDATE SET
                  title = excluded.title,
                  heading = excluded.heading,
                  body = excluded.body,
                  source = excluded.source,
                  source_type = excluded.source_type,
                  content_sha256 = excluded.content_sha256,
                  updated_at_utc = datetime('now')
                ",
                params![
                    doc.doc_id,
                    doc.title,
                    doc.heading,
                    doc.body,
                    doc.source,
                    doc.source_type,
                    content_sha256,
                ],
            )?;
            Ok(())
        })
        .await?;

        Ok(sha_ret)
    }

    pub async fn search_bm25(
        pool: &VaultPool,
        query: Bm25Query,
    ) -> Result<Vec<Bm25Hit>, IndexingError> {
        let match_expr = query.build_match_expression()?;
        let sql = query.build_sql();
        let w_title = query.title_weight;
        let w_heading = query.heading_weight;
        let w_body = query.body_weight;
        let limit = query.limit as i64;

        let hits = pool
            .with_readonly(move |conn| {
                let mut stmt = conn.prepare(sql)?;
                let rows = stmt.query_map(
                    params![match_expr, w_title, w_heading, w_body, limit],
                    |row| {
                        Ok(Bm25Hit {
                            doc_id: row.get(0)?,
                            title: row.get(1)?,
                            heading: row.get(2)?,
                            source: row.get(3)?,
                            bm25_score: row.get(4)?,
                            snippet: row.get(5)?,
                        })
                    },
                )?;
                let mut out = Vec::new();
                for r in rows {
                    out.push(r?);
                }
                Ok(out)
            })
            .await?;

        Ok(hits)
    }
}

fn compute_doc_digest(doc: &VaultDocumentInput) -> String {
    let mut hasher = Sha256::new();
    hasher.update(doc.doc_id.as_bytes());
    hasher.update(b"\0");
    hasher.update(doc.title.as_bytes());
    hasher.update(b"\0");
    hasher.update(doc.heading.as_bytes());
    hasher.update(b"\0");
    hasher.update(doc.body.as_bytes());
    hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect()
}
````

---

## File: `04-BETA-LIQUID-MERCURY-VAULT/src/lib.rs`

- Bytes: 547 | SHA-256: `b579f747c29442122d8c83b5f12a2db46e2076c4e4482c74191168224dfffb72`

````rust
pub mod encryption;
pub mod indexing;
pub mod provenance;
pub mod retrieval;
pub mod storage;

pub use encryption::{EncryptedEnvelope, EncryptionError, EnvelopeCipher, SecretKeyMaterial};
pub use indexing::{Bm25Hit, Bm25Query, Fts5IndexManager, IndexingError, VaultDocumentInput};
pub use provenance::{CheckpointCommitment, MerkleInventory, MerkleRecord};
pub use retrieval::{HybridHit, HybridSearchConfig, HybridSearchRouter, RetrievalError, VectorRecord};
pub use storage::{VaultPool, VaultStorageConfig, VaultStorageError, INIT_MIGRATION_SQL};
````

---

## File: `04-BETA-LIQUID-MERCURY-VAULT/src/provenance/mod.rs`

- Bytes: 2906 | SHA-256: `f602e7f3e320b3a6c0e715558480203d6d6c55358b4365d01ba6c6577cbfbb44`

````rust
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MerkleRecord {
    pub record_id: String,
    pub content_sha256: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CheckpointCommitment {
    pub checkpoint_id: String,
    pub checkpoint_seq: u64,
    pub merkle_root: String,
    pub record_count: usize,
    pub audit_tip_hash: String,
    pub created_at_ms: u64,
}

/// Domain-separated SHA-256 Merkle tree commitment builder for Vault record inventories.
pub struct MerkleInventory;

impl MerkleInventory {
    pub fn hash_leaf(record: &MerkleRecord) -> String {
        let mut hasher = Sha256::new();
        hasher.update(b"MERCURY_VAULT_LEAF_V1:");
        hasher.update(record.record_id.as_bytes());
        hasher.update(b"\0");
        hasher.update(record.content_sha256.as_bytes());
        hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect()
    }

    pub fn hash_node(left: &str, right: &str) -> String {
        let mut hasher = Sha256::new();
        hasher.update(b"MERCURY_VAULT_NODE_V1:");
        hasher.update(left.as_bytes());
        hasher.update(b":");
        hasher.update(right.as_bytes());
        hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect()
    }

    /// Computes a canonical domain-separated Merkle root sorted by `record_id`.
    pub fn compute_root(records: &[MerkleRecord]) -> String {
        if records.is_empty() {
            let mut hasher = Sha256::new();
            hasher.update(b"MERCURY_VAULT_EMPTY_V1");
            return hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect();
        }

        let mut sorted: Vec<&MerkleRecord> = records.iter().collect();
        sorted.sort_by(|a, b| a.record_id.cmp(&b.record_id));

        let mut level: Vec<String> = sorted.into_iter().map(Self::hash_leaf).collect();
        while level.len() > 1 {
            let mut next = Vec::with_capacity((level.len() + 1) / 2);
            for pair in level.chunks(2) {
                let left = &pair[0];
                let right = if pair.len() == 2 { &pair[1] } else { &pair[0] };
                next.push(Self::hash_node(left, right));
            }
            level = next;
        }
        level.into_iter().next().expect("non-empty Merkle root")
    }

    pub fn build_commitment(
        checkpoint_id: impl Into<String>,
        checkpoint_seq: u64,
        records: &[MerkleRecord],
        audit_tip_hash: impl Into<String>,
        created_at_ms: u64,
    ) -> CheckpointCommitment {
        CheckpointCommitment {
            checkpoint_id: checkpoint_id.into(),
            checkpoint_seq,
            merkle_root: Self::compute_root(records),
            record_count: records.len(),
            audit_tip_hash: audit_tip_hash.into(),
            created_at_ms,
        }
    }
}
````

---

## File: `04-BETA-LIQUID-MERCURY-VAULT/src/retrieval/mod.rs`

- Bytes: 6985 | SHA-256: `55c4dc7631d79ee387b7f50efa3b64e8712fe28b42212815857781c814058936`

````rust
use crate::indexing::{Bm25Query, Fts5IndexManager, IndexingError};
use crate::storage::{VaultPool, VaultStorageError};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fmt;

#[derive(Debug)]
pub enum RetrievalError {
    Storage(VaultStorageError),
    Indexing(IndexingError),
    DimensionMismatch { expected: usize, actual: usize },
}

impl fmt::Display for RetrievalError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            RetrievalError::Storage(e) => write!(f, "Retrieval storage error: {}", e),
            RetrievalError::Indexing(e) => write!(f, "Retrieval indexing error: {}", e),
            RetrievalError::DimensionMismatch { expected, actual } => write!(
                f,
                "Embedding dimension mismatch: expected {}, got {}",
                expected, actual
            ),
        }
    }
}

impl std::error::Error for RetrievalError {}

impl From<VaultStorageError> for RetrievalError {
    fn from(err: VaultStorageError) -> Self {
        RetrievalError::Storage(err)
    }
}

impl From<IndexingError> for RetrievalError {
    fn from(err: IndexingError) -> Self {
        RetrievalError::Indexing(err)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VectorRecord {
    pub doc_id: String,
    pub model: String,
    pub vector: Vec<f32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HybridSearchConfig {
    pub rrf_k: f64,
    pub lexical_weight: f64,
    pub vector_weight: f64,
    pub limit: usize,
}

impl Default for HybridSearchConfig {
    fn default() -> Self {
        Self {
            rrf_k: 60.0,
            lexical_weight: 1.0,
            vector_weight: 1.0,
            limit: 10,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HybridHit {
    pub doc_id: String,
    pub rrf_score: f64,
    pub lexical_rank: Option<usize>,
    pub vector_rank: Option<usize>,
    pub cosine_distance: Option<f64>,
    pub snippet: Option<String>,
}

/// Hybrid retrieval router fusing SQLite FTS5 BM25 lexical ranks and cosine vector
/// distances using Reciprocal Rank Fusion (RRF).
pub struct HybridSearchRouter;

impl HybridSearchRouter {
    pub async fn upsert_embedding(
        pool: &VaultPool,
        record: VectorRecord,
    ) -> Result<(), RetrievalError> {
        let dims = record.vector.len() as i64;
        let encoded = serde_json::to_string(&record.vector).unwrap_or_else(|_| "[]".to_string());

        pool.with_writer(move |conn| {
            conn.execute(
                "
                INSERT INTO vault_embeddings (doc_id, model, dims, embedding)
                VALUES (?1, ?2, ?3, ?4)
                ON CONFLICT(doc_id) DO UPDATE SET
                  model = excluded.model,
                  dims = excluded.dims,
                  embedding = excluded.embedding,
                  updated_at = datetime('now')
                ",
                params![record.doc_id, record.model, dims, encoded],
            )?;
            Ok(())
        })
        .await?;

        Ok(())
    }

    pub async fn search_hybrid(
        pool: &VaultPool,
        query_text: &str,
        query_vector: Option<&[f32]>,
        config: HybridSearchConfig,
    ) -> Result<Vec<HybridHit>, RetrievalError> {
        let lexical_hits = if query_text.trim().is_empty() {
            Vec::new()
        } else {
            Fts5IndexManager::search_bm25(pool, Bm25Query::new(query_text, config.limit * 3))
                .await
                .unwrap_or_default()
        };

        let vector_candidates: Vec<(String, f64)> = if let Some(q_vec) = query_vector {
            let stored = pool
                .with_readonly(|conn| {
                    let mut stmt =
                        conn.prepare("SELECT doc_id, embedding FROM vault_embeddings")?;
                    let rows = stmt.query_map([], |row| {
                        let id: String = row.get(0)?;
                        let raw: String = row.get(1)?;
                        Ok((id, raw))
                    })?;
                    let mut out = Vec::new();
                    for r in rows {
                        out.push(r?);
                    }
                    Ok(out)
                })
                .await?;

            let mut scored = Vec::new();
            for (doc_id, raw_json) in stored {
                if let Ok(vec) = serde_json::from_str::<Vec<f32>>(&raw_json) {
                    if vec.len() == q_vec.len() && !vec.is_empty() {
                        let dist = cosine_distance(q_vec, &vec);
                        scored.push((doc_id, dist));
                    }
                }
            }
            scored.sort_by(|a, b| a.1.total_cmp(&b.1));
            scored.truncate(config.limit * 3);
            scored
        } else {
            Vec::new()
        };

        let mut merged: HashMap<String, HybridHit> = HashMap::new();

        for (idx, hit) in lexical_hits.into_iter().enumerate() {
            let rank = idx + 1;
            let contrib = config.lexical_weight / (config.rrf_k + rank as f64);
            let entry = merged.entry(hit.doc_id.clone()).or_insert_with(|| HybridHit {
                doc_id: hit.doc_id,
                rrf_score: 0.0,
                lexical_rank: None,
                vector_rank: None,
                cosine_distance: None,
                snippet: None,
            });
            entry.rrf_score += contrib;
            entry.lexical_rank = Some(rank);
            entry.snippet = Some(hit.snippet);
        }

        for (idx, (doc_id, dist)) in vector_candidates.into_iter().enumerate() {
            let rank = idx + 1;
            let contrib = config.vector_weight / (config.rrf_k + rank as f64);
            let entry = merged.entry(doc_id.clone()).or_insert_with(|| HybridHit {
                doc_id,
                rrf_score: 0.0,
                lexical_rank: None,
                vector_rank: None,
                cosine_distance: None,
                snippet: None,
            });
            entry.rrf_score += contrib;
            entry.vector_rank = Some(rank);
            entry.cosine_distance = Some(dist);
        }

        let mut out: Vec<HybridHit> = merged.into_values().collect();
        out.sort_by(|a, b| b.rrf_score.total_cmp(&a.rrf_score));
        out.truncate(config.limit.max(1));
        Ok(out)
    }
}

/// Computes `1.0 - cosine_similarity(a, b)` in `[0.0, 2.0]`.
pub fn cosine_distance(a: &[f32], b: &[f32]) -> f64 {
    let mut dot = 0.0f64;
    let mut norm_a = 0.0f64;
    let mut norm_b = 0.0f64;
    for (&x, &y) in a.iter().zip(b.iter()) {
        let xf = x as f64;
        let yf = y as f64;
        dot += xf * yf;
        norm_a += xf * xf;
        norm_b += yf * yf;
    }
    let denom = norm_a.sqrt() * norm_b.sqrt();
    if denom <= f64::EPSILON {
        1.0
    } else {
        (1.0 - (dot / denom)).clamp(0.0, 2.0)
    }
}
````

---

## File: `04-BETA-LIQUID-MERCURY-VAULT/src/storage/mod.rs`

- Bytes: 16215 | SHA-256: `0c2a93f19d4e813940952d4964116a36e1bf03d0a53b65f7c8896405abcdffb3`

````rust
use rusqlite::hooks::{AuthAction, AuthContext, Authorization};
use rusqlite::{Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use std::fmt;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::sync::{Mutex, Semaphore};

/// Embedded canonical schema migration (`001_init.sql`).
pub const INIT_MIGRATION_SQL: &str = include_str!("../../databases/migrations/001_init.sql");

#[derive(Debug)]
pub enum VaultStorageError {
    Sqlite(rusqlite::Error),
    PoolClosed,
    InvalidPath(String),
}

impl fmt::Display for VaultStorageError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            VaultStorageError::Sqlite(e) => write!(f, "Vault SQLite error: {}", e),
            VaultStorageError::PoolClosed => write!(f, "Vault connection pool is closed"),
            VaultStorageError::InvalidPath(p) => write!(f, "Invalid vault database path: {}", p),
        }
    }
}

impl std::error::Error for VaultStorageError {}

impl From<rusqlite::Error> for VaultStorageError {
    fn from(err: rusqlite::Error) -> Self {
        VaultStorageError::Sqlite(err)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultStorageConfig {
    pub db_path: PathBuf,
    pub max_read_connections: usize,
    pub busy_timeout_ms: u64,
    pub wal_mode: bool,
}

impl Default for VaultStorageConfig {
    fn default() -> Self {
        Self {
            db_path: PathBuf::from(".liquid_mercury_vault.db"),
            max_read_connections: 4,
            busy_timeout_ms: 5_000,
            wal_mode: true,
        }
    }
}

/// Async SQLite connection pool managing a serialized WAL writer handle and bounded
/// read-only query connections constrained by a VDBE authorizer.
pub struct VaultPool {
    config: VaultStorageConfig,
    writer: Arc<Mutex<Connection>>,
    read_permits: Arc<Semaphore>,
}

impl VaultPool {
    /// Opens the vault SQLite database, enforces WAL pragmas, and runs `001_init.sql`.
    pub async fn open(config: VaultStorageConfig) -> Result<Self, VaultStorageError> {
        let writer_cfg = config.clone();
        let conn = tokio::task::spawn_blocking(move || -> Result<Connection, VaultStorageError> {
            let c = Connection::open(&writer_cfg.db_path)?;
            Self::configure_writer_pragmas(&c, &writer_cfg)?;
            c.execute_batch(INIT_MIGRATION_SQL)?;
            Ok(c)
        })
        .await
        .map_err(|_| VaultStorageError::PoolClosed)??;

        let max_reads = config.max_read_connections.max(1);
        Ok(Self {
            config,
            writer: Arc::new(Mutex::new(conn)),
            read_permits: Arc::new(Semaphore::new(max_reads)),
        })
    }

    /// Opens an in-memory WAL-emulated vault pool (ideal for isolated unit testing).
    pub fn open_in_memory() -> Result<Self, VaultStorageError> {
        let cfg = VaultStorageConfig {
            db_path: PathBuf::from(":memory:"),
            max_read_connections: 1,
            busy_timeout_ms: 2_000,
            wal_mode: false,
        };
        let conn = Connection::open_in_memory()?;
        Self::configure_writer_pragmas(&conn, &cfg)?;
        conn.execute_batch(INIT_MIGRATION_SQL)?;
        Ok(Self {
            config: cfg,
            writer: Arc::new(Mutex::new(conn)),
            read_permits: Arc::new(Semaphore::new(1)),
        })
    }

    pub fn db_path(&self) -> &Path {
        &self.config.db_path
    }

    fn configure_writer_pragmas(
        conn: &Connection,
        cfg: &VaultStorageConfig,
    ) -> Result<(), VaultStorageError> {
        conn.busy_timeout(std::time::Duration::from_millis(cfg.busy_timeout_ms))?;
        let journal = if cfg.wal_mode {
            "PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;"
        } else {
            ""
        };
        conn.execute_batch(&format!(
            "
            {journal}
            PRAGMA foreign_keys = ON;
            PRAGMA temp_store = MEMORY;
            "
        ))?;
        Ok(())
    }

    /// Executes an exclusive write closure against the serialized WAL writer handle.
    pub async fn with_writer<F, R>(&self, f: F) -> Result<R, VaultStorageError>
    where
        F: FnOnce(&mut Connection) -> Result<R, VaultStorageError> + Send + 'static,
        R: Send + 'static,
    {
        let mut guard = self.writer.lock().await;
        f(&mut guard)
    }

    /// Executes a read-only query under semaphore backpressure.
    /// For file-backed vaults, opens a dedicated hardened `SQLITE_OPEN_READ_ONLY` handle
    /// protected by a fail-closed VDBE authorizer (`Select`/`Read`/`Function` only).
    pub async fn with_readonly<F, R>(&self, f: F) -> Result<R, VaultStorageError>
    where
        F: FnOnce(&Connection) -> Result<R, VaultStorageError> + Send + 'static,
        R: Send + 'static,
    {
        let _permit = self
            .read_permits
            .acquire()
            .await
            .map_err(|_| VaultStorageError::PoolClosed)?;

        if self.config.db_path == Path::new(":memory:") {
            let guard = self.writer.lock().await;
            return f(&guard);
        }

        let path = self.config.db_path.clone();
        let timeout_ms = self.config.busy_timeout_ms;
        tokio::task::spawn_blocking(move || -> Result<R, VaultStorageError> {
            let conn = Connection::open_with_flags(
                path,
                OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
            )?;
            conn.busy_timeout(std::time::Duration::from_millis(timeout_ms))?;
            conn.execute_batch("PRAGMA query_only = ON; PRAGMA foreign_keys = ON;")?;
            install_readonly_vdbe_authorizer(&conn)?;
            f(&conn)
        })
        .await
        .map_err(|_| VaultStorageError::PoolClosed)?
    }
}

/// Fail-closed SQLite VDBE authorizer enforcing read-only Vault Query Plane access.
pub fn install_readonly_vdbe_authorizer(conn: &Connection) -> rusqlite::Result<()> {
    // Enforce query_only and attach FTS5 virtual table handle before installing the
    // VDBE authorizer (SQLite FTS5 xConnect runs internal `sqlite_master` declaration
    // checks once per connection on initial virtual-table attachment).
    conn.execute_batch("PRAGMA query_only = ON; PRAGMA foreign_keys = ON;")?;
    let _ = conn.execute_batch("SELECT rowid FROM vault_fts LIMIT 0;");

    conn.authorizer(Some(|ctx: AuthContext<'_>| match ctx.action {
        AuthAction::Select { .. }
        | AuthAction::Read { .. }
        | AuthAction::Function { .. }
        | AuthAction::Recursive { .. }
        | AuthAction::Transaction { .. }
        | AuthAction::Savepoint { .. } => Authorization::Allow,
        // FTS5 reads `PRAGMA data_version` (value = None) to sync its segment cache across WAL writes.
        AuthAction::Pragma {
            pragma_name,
            pragma_value: None,
        } if pragma_name.eq_ignore_ascii_case("data_version") => Authorization::Allow,
        _ => Authorization::Deny,
    }));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::encryption::{EncryptedEnvelope, EnvelopeCipher, SecretKeyMaterial};
    use crate::indexing::{Bm25Query, Fts5IndexManager, VaultDocumentInput};
    use crate::provenance::{MerkleInventory, MerkleRecord};
    use crate::retrieval::{HybridSearchConfig, HybridSearchRouter, VectorRecord};

    #[tokio::test]
    async fn file_backed_wal_and_readonly_vdbe_authorizer_work_together() {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let db_path = std::env::temp_dir().join(format!("mercury_vault_test_{nanos}.db"));
        let cfg = VaultStorageConfig {
            db_path: db_path.clone(),
            max_read_connections: 2,
            busy_timeout_ms: 2_000,
            wal_mode: true,
        };

        let pool = VaultPool::open(cfg).await.expect("open file-backed vault");

        let sha = Fts5IndexManager::upsert_document(
            &pool,
            VaultDocumentInput {
                doc_id: "doc_1".to_string(),
                title: "Sovereign Substrate".to_string(),
                heading: "Rule S4".to_string(),
                body: "VDBE authorizer blocks mutations on readonly vault handles".to_string(),
                source: Some("docs/SOVEREIGN_SUBSTRATE.md".to_string()),
                source_type: "spec".to_string(),
            },
        )
        .await
        .expect("upsert document");
        assert_eq!(sha.len(), 64);

        // Read-only VDBE handle: SELECT succeeds (and PRAGMA query_only=ON succeeded before locking)
        let count: i64 = pool
            .with_readonly(|conn| {
                Ok(conn.query_row("SELECT COUNT(*) FROM vault_docs", [], |r| r.get(0))?)
            })
            .await
            .expect("readonly select");
        assert_eq!(count, 1);

        // Read-only VDBE handle: INSERT must be denied
        let insert_res = pool
            .with_readonly(|conn| {
                conn.execute(
                    "INSERT INTO vault_docs (doc_id, content_sha256) VALUES ('evil', '00')",
                    [],
                )?;
                Ok(())
            })
            .await;
        assert!(insert_res.is_err(), "INSERT must be denied on readonly handle");

        // Read-only VDBE handle: UPDATE must be denied
        let update_res = pool
            .with_readonly(|conn| {
                conn.execute(
                    "UPDATE vault_docs SET title = 'tampered' WHERE doc_id = 'doc_1'",
                    [],
                )?;
                Ok(())
            })
            .await;
        assert!(update_res.is_err(), "UPDATE must be denied on readonly handle");

        // Read-only VDBE handle: PRAGMA must be denied after authorizer lock
        let pragma_res = pool
            .with_readonly(|conn| {
                conn.execute_batch("PRAGMA query_only = OFF;")?;
                Ok(())
            })
            .await;
        assert!(pragma_res.is_err(), "PRAGMA must be denied after VDBE lock");

        // Read-only VDBE handle: ATTACH must be denied
        let attach_res = pool
            .with_readonly(|conn| {
                conn.execute_batch("ATTACH DATABASE ':memory:' AS evil;")?;
                Ok(())
            })
            .await;
        assert!(attach_res.is_err(), "ATTACH must be denied on readonly handle");

        // FTS5 BM25 + Hybrid vector search
        let hits = Fts5IndexManager::search_bm25(&pool, Bm25Query::new("VDBE authorizer", 5))
            .await
            .expect("bm25 search");
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].doc_id, "doc_1");

        HybridSearchRouter::upsert_embedding(
            &pool,
            VectorRecord {
                doc_id: "doc_1".to_string(),
                model: "test-embed".to_string(),
                vector: vec![1.0, 0.0, 0.0],
            },
        )
        .await
        .expect("upsert embedding");

        let hybrid = HybridSearchRouter::search_hybrid(
            &pool,
            "Sovereign",
            Some(&[1.0, 0.0, 0.0]),
            HybridSearchConfig::default(),
        )
        .await
        .expect("hybrid search");
        assert_eq!(hybrid.len(), 1);
        assert_eq!(hybrid[0].doc_id, "doc_1");

        drop(pool);
        let _ = std::fs::remove_file(&db_path);
        let _ = std::fs::remove_file(db_path.with_extension("db-wal"));
        let _ = std::fs::remove_file(db_path.with_extension("db-shm"));
    }

    #[test]
    fn encryption_zeroize_and_merkle_provenance_roundtrip() {
        let mut passphrase = "oracle-vault-secret".to_string();
        let key = SecretKeyMaterial::derive_from_passphrase("vk_1", &mut passphrase);
        assert!(passphrase.is_empty());

        let mut plaintext = b"deterministic-secret-payload".to_vec();
        let mut env = EnvelopeCipher::seal(&key, b"nonce_01", &mut plaintext).expect("seal");
        assert!(plaintext.iter().all(|&b| b == 0));

        let unsealed = EnvelopeCipher::unseal(&key, &env).expect("unseal");
        assert_eq!(unsealed, b"deterministic-secret-payload");

        env.ciphertext_hex = "ff".repeat(28);
        assert!(EnvelopeCipher::unseal(&key, &env).is_err());

        let r1 = vec![
            MerkleRecord {
                record_id: "b".to_string(),
                content_sha256: "22".repeat(32),
            },
            MerkleRecord {
                record_id: "a".to_string(),
                content_sha256: "11".repeat(32),
            },
        ];
        let r2 = vec![r1[1].clone(), r1[0].clone()];
        assert_eq!(MerkleInventory::compute_root(&r1), MerkleInventory::compute_root(&r2));
    }

    #[tokio::test]
    async fn schema_tables_for_secrets_audit_and_checkpoints_roundtrip() {
        let pool = VaultPool::open_in_memory().expect("open in-memory vault");
        let mut passphrase = "vault-schema-passphrase".to_string();
        let key = SecretKeyMaterial::derive_from_passphrase("vk_schema", &mut passphrase);
        let mut plaintext = b"api_secret_payload".to_vec();
        let env = EnvelopeCipher::seal(&key, b"nonce_schema", &mut plaintext).expect("seal");

        let commitment = MerkleInventory::build_commitment(
            "ckpt_001",
            1,
            &[MerkleRecord {
                record_id: "doc_1".to_string(),
                content_sha256: "aa".repeat(32),
            }],
            "bb".repeat(32),
            1_700_000_000_000,
        );

        let env_clone = env.clone();
        let ckpt_clone = commitment.clone();
        pool.with_writer(move |conn| {
            conn.execute(
                "INSERT INTO vault_secrets (secret_id, key_id, nonce_hex, ciphertext_hex, mac_hex) VALUES (?1, ?2, ?3, ?4, ?5)",
                rusqlite::params![
                    "sec_1",
                    env_clone.key_id,
                    env_clone.nonce_hex,
                    env_clone.ciphertext_hex,
                    env_clone.mac_hex,
                ],
            )?;
            conn.execute(
                "INSERT INTO audit_log (seq, timestamp_ms, prev_hash, payload_json, entry_hash) VALUES (?1, ?2, ?3, ?4, ?5)",
                rusqlite::params![1i64, 1_700_000_000_000i64, "0".repeat(64), "{\"op\":\"seal\"}", "bb".repeat(32)],
            )?;
            conn.execute(
                "INSERT INTO checkpoint_metadata (checkpoint_id, checkpoint_seq, merkle_root, record_count, audit_tip_hash, created_at_ms) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                rusqlite::params![
                    ckpt_clone.checkpoint_id,
                    ckpt_clone.checkpoint_seq as i64,
                    ckpt_clone.merkle_root,
                    ckpt_clone.record_count as i64,
                    ckpt_clone.audit_tip_hash,
                    ckpt_clone.created_at_ms as i64,
                ],
            )?;
            Ok(())
        })
        .await
        .expect("write schema rows");

        let (loaded_env, loaded_root): (EncryptedEnvelope, String) = pool
            .with_readonly(|conn| {
                let loaded_env = conn.query_row(
                    "SELECT key_id, nonce_hex, ciphertext_hex, mac_hex FROM vault_secrets WHERE secret_id = 'sec_1'",
                    [],
                    |r| {
                        Ok(EncryptedEnvelope {
                            key_id: r.get(0)?,
                            nonce_hex: r.get(1)?,
                            ciphertext_hex: r.get(2)?,
                            mac_hex: r.get(3)?,
                        })
                    },
                )?;
                let loaded_root: String = conn.query_row(
                    "SELECT merkle_root FROM checkpoint_metadata WHERE checkpoint_seq = 1",
                    [],
                    |r| r.get(0),
                )?;
                Ok((loaded_env, loaded_root))
            })
            .await
            .expect("read schema rows");

        assert_eq!(EnvelopeCipher::unseal(&key, &loaded_env).expect("unseal"), b"api_secret_payload");
        assert_eq!(loaded_root, commitment.merkle_root);
    }
}
````
