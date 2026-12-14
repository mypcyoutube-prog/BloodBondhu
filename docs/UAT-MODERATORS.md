# UAT script for moderators + bug sheet (Part 13, Task 7)

Prerequisites: moderator account (union scope), second phone for a "requester" account, staging environment.

| # | Scenario | Expected |
|---|---|---|
| 1 | Requester creates an urgent request in the moderator's union | Moderator sees it in "New requests" within a minute; requester gets confirmation |
| 2 | Moderator opens the request and calls the contact | Number revealed once, `audit_logs` entry exists |
| 3 | A donor responds "I will come" | Requester notified; responders list shows the donor |
| 4 | Requester marks fulfilled, selects the responder | Donation recorded; donor badge / last_donation_date updated |
| 5 | The request is reported 3 times (different accounts) | Status auto-hides; system audit entry; moderators notified |
| 6 | Moderator hides a fake post with a reason | Post hidden; restore (undo) works from the admin panel |
| 7 | Moderator submits a delete request | super_admin sees it in the queue; only super_admin can approve/reject |
| 8 | Moderator proposes a new union_mod | Status pending; the candidate has no access until approved |
| 9 | super_admin approves the proposal | New moderator immediately sees only that union's data |
| 10 | Moderator tries to view another union's request | 403 / not visible |
| 11 | Send a broadcast to the union | Recipient count recorded; stays pending if approval required |
| 12 | Create an event (union_mod) | Pending until a higher level approves; interest count works |

## Bug sheet template

```
ID: UAT-###        Date:        Reporter:
Area: app / admin-web / public-web / backend
Severity: P0 (blocker) / P1 / P2 / P3
Steps to reproduce:
Expected:
Actual:
Screenshot/screen recording:
Device + OS / browser:
Backend log ref (time):
Status: open / in-progress / fixed / deferred
```
