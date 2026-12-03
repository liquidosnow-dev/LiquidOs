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
