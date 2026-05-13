# SyncPlan Security Specification

## 1. Data Invariants
- A `User` profile must be owned by the authenticated user.
- A `Plan` can only be read/written by its owner or listed collaborators.
- An `Event` must belong to a `Plan` and can only be managed by someone with access to that `Plan`.
- `userId` in profiles and `ownerId` in plans must be immutable after creation.
- Timestamps must be server-generated.

## 2. The "Dirty Dozen" Payloads (Denial Tests)
1. **Identity Spoofing**: Creating a profile with a different `userId`.
2. **Unauthorized Access**: Reading a plan where user is not owner or collaborator.
3. **Malicious Collaboration**: Adding yourself as a collaborator to someone else's plan.
4. **Data Corruption**: Injecting a 1MB string into an event title.
5. **State Shortcut**: Setting `completed` on an event in a plan you don't have access to.
6. **Orphaned Write**: Creating an event for a plan ID that doesn't exist.
7. **Type Mismatch**: Sending a string for `dayIndex`.
8. **Boundary Breach**: Setting `dayIndex` to 10 or `startHour` to 30.
9. **Identity Theft**: Updating someone else's profile `settings`.
10. **Plan Hijacking**: Changing the `ownerId` of an existing plan.
11. **Timestamp Forgery**: Providing a manual `createdAt` instead of server timestamp.
12. **PII Leak**: A user trying to list all profiles in the `users` collection.

## 3. Test Runner (Draft Rules)
The rules must be written to ensure all the above fail.
