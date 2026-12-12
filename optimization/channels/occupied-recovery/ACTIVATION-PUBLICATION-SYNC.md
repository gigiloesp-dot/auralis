# Post-rename durability reconciliation in the repeated-recovery lab

Passing all stage checks and observing a prepared canonical file does not establish that the previous process finished syncing its directory. The synthetic preparation runner now checks the same transaction, owner/epoch and account revision/receipt evidence under the exclusive Linux lease, then syncs the directory again before advancing or acknowledging already observed progress. A sync failure has no success acknowledgment. Directory syncing assumes the two canonical files share this private local directory; no Windows or reboot/power-loss claim is made.

New boundary tests only: `node --test --test-name-pattern 'post-rename' optimization/channels/occupied-recovery/activation-retry.lab.test.mjs`, 2/2 passed. Real SIGKILLs immediately after publishing the intent, award and prepared records, but before syncing the directory, left observable state. Additional killed retries around reconciliation showed no premature acknowledgment. Final retry remained quarantined with the old epoch and awarded exactly once. A missing receipt with an advanced account revision after an interrupted award was rejected and no balance was changed.

The lab does not start serving, rotate actual ownership, repair damaged receipt history, or change any LAN57 production path. Rollback: revert this lab-only checkpoint.
