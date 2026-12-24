# Dog treat tracker

Barker's calorie and treat log. One page (`index.html`), data in a Firebase Realtime Database.

## Who can open it

People sign in with Google, and the database rules decide who is family. Nothing on the page itself protects the data.

## Setting up the sign-in (once, in the Firebase console)

Do these in order, so nobody is locked out halfway.

1. **Authentication > Sign-in method:** turn on **Google**.
2. **Authentication > Settings > Authorized domains:** add the site's address (`jeffthebever2.github.io`) and any other site that shows this data.
3. Merge this change, open the tracker and check that each person can sign in.
4. **Realtime Database > Rules:** copy the current rules somewhere safe, then paste `database.rules.json`. Replace the two example addresses, in both lines, with the family's Google addresses. Write each dot in the domain as `[.]` and put `|` between people.
5. Publish, then open the tracker again as each person.

To undo step 4, paste the old rules back. Keep real addresses out of this public repo.
