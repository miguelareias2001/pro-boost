import { describe, it, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { acquireMintLock, releaseMintLock, cleanupStaleLocks } from "../lib/claim-lock"

describe("claim-lock (in-memory mint lock)", () => {
	beforeEach(() => {
		// Force cleanup of any stale locks between tests
		cleanupStaleLocks()
	})

	it("acquires first lock successfully", () => {
		const result = acquireMintLock("pi_test1")
		assert.equal(result, true, "first acquire should return true")

		// Cleanup
		releaseMintLock("pi_test1")
	})

	it("rejects second acquire on same paymentIntentId (race condition detected)", () => {
		const first = acquireMintLock("pi_test1")
		assert.equal(first, true, "first acquire should succeed")

		const second = acquireMintLock("pi_test1")
		assert.equal(second, false, "second acquire for same ID must fail")

		// Cleanup
		releaseMintLock("pi_test1")
	})

	it("allows re-acquire after release", () => {
		acquireMintLock("pi_test1")
		releaseMintLock("pi_test1")

		const result = acquireMintLock("pi_test1")
		assert.equal(result, true, "re-acquire after release should succeed")

		// Cleanup
		releaseMintLock("pi_test1")
	})

	it("isolates different paymentIntentIds — no interference", () => {
		const lock1 = acquireMintLock("pi_test1")
		const lock2 = acquireMintLock("pi_test2")

		assert.equal(lock1, true, "first ID should acquire successfully")
		assert.equal(lock2, true, "second ID should acquire independently")

		// Verify the first is still locked
		const lock1Again = acquireMintLock("pi_test1")
		assert.equal(lock1Again, false, "first ID should still be locked")

		// Cleanup
		releaseMintLock("pi_test1")
		releaseMintLock("pi_test2")
	})

	it("simulates concurrent race — only one caller wins", () => {
		// Simulate two concurrent callers trying to acquire the same lock.
		// In a single-threaded event loop, the first synchronous call wins,
		// the second loses. This proves the lock prevents double-entry.
		const caller1Won = acquireMintLock("pi_race")
		const caller2Won = acquireMintLock("pi_race")

		// Exactly one must succeed
		assert.equal(caller1Won, true, "caller 1 should win the race")
		assert.equal(caller2Won, false, "caller 2 should be rejected")

		// Cleanup
		releaseMintLock("pi_race")
	})

	it("releases lock even after error (try/finally pattern)", () => {
		// Simulate the try/acquire/catch/finally/release pattern from route.ts
		const lockId = "pi_error_test"
		const acquired = acquireMintLock(lockId)
		assert.equal(acquired, true, "initial acquire should succeed")

		try {
			// Simulate an error during processing
			throw new Error("simulated processing failure")
		} catch {
			// Error caught (as in the real route)
		} finally {
			releaseMintLock(lockId)
		}

		// After the finally block releases, the lock must be available again
		const reacquired = acquireMintLock(lockId)
		assert.equal(reacquired, true, "lock must be available after finally release")

		// Cleanup
		releaseMintLock(lockId)
	})
})
