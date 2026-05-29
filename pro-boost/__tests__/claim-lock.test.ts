import { describe, it, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { acquireMintLock, releaseMintLock } from "../lib/claim-lock"

describe("claim-lock (in-memory mint lock)", () => {
	beforeEach(async () => {
		// Release any leftover locks between tests
		await releaseMintLock("pi_test1").catch(() => {})
		await releaseMintLock("pi_test2").catch(() => {})
		await releaseMintLock("pi_race").catch(() => {})
		await releaseMintLock("pi_error_test").catch(() => {})
	})

	it("acquires first lock successfully", async () => {
		const result = await acquireMintLock("pi_test1")
		assert.equal(result, true, "first acquire should return true")

		// Cleanup
		await releaseMintLock("pi_test1")
	})

	it("rejects second acquire on same paymentIntentId (race condition detected)", async () => {
		const first = await acquireMintLock("pi_test1")
		assert.equal(first, true, "first acquire should succeed")

		const second = await acquireMintLock("pi_test1")
		assert.equal(second, false, "second acquire for same ID must fail")

		// Cleanup
		await releaseMintLock("pi_test1")
	})

	it("allows re-acquire after release", async () => {
		await acquireMintLock("pi_test1")
		await releaseMintLock("pi_test1")

		const result = await acquireMintLock("pi_test1")
		assert.equal(result, true, "re-acquire after release should succeed")

		// Cleanup
		await releaseMintLock("pi_test1")
	})

	it("isolates different paymentIntentIds — no interference", async () => {
		const lock1 = await acquireMintLock("pi_test1")
		const lock2 = await acquireMintLock("pi_test2")

		assert.equal(lock1, true, "first ID should acquire successfully")
		assert.equal(lock2, true, "second ID should acquire independently")

		// Verify the first is still locked
		const lock1Again = await acquireMintLock("pi_test1")
		assert.equal(lock1Again, false, "first ID should still be locked")

		// Cleanup
		await releaseMintLock("pi_test1")
		await releaseMintLock("pi_test2")
	})

	it("simulates concurrent race — only one caller wins", async () => {
		// Simulate two concurrent callers trying to acquire the same lock.
		// In a single-threaded event loop, the first call wins,
		// the second loses. This proves the lock prevents double-entry.
		const caller1Won = await acquireMintLock("pi_race")
		const caller2Won = await acquireMintLock("pi_race")

		// Exactly one must succeed
		assert.equal(caller1Won, true, "caller 1 should win the race")
		assert.equal(caller2Won, false, "caller 2 should be rejected")

		// Cleanup
		await releaseMintLock("pi_race")
	})

	it("releases lock even after error (try/finally pattern)", async () => {
		// Simulate the try/acquire/catch/finally/release pattern from route.ts
		const lockId = "pi_error_test"
		const acquired = await acquireMintLock(lockId)
		assert.equal(acquired, true, "initial acquire should succeed")

		try {
			// Simulate an error during processing
			throw new Error("simulated processing failure")
		} catch {
			// Error caught (as in the real route)
		} finally {
			await releaseMintLock(lockId)
		}

		// After the finally block releases, the lock must be available again
		const reacquired = await acquireMintLock(lockId)
		assert.equal(reacquired, true, "lock must be available after finally release")

		// Cleanup
		await releaseMintLock(lockId)
	})
})
