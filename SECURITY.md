## Security & Secrets Cleanup

Summary
- I redacted embedded keys and removed native Google/Firebase files from this repository's local history.

Important next steps (required to complete cleanup remotely)
1. Verify local state and confirm with collaborators.
2. Force-push rewritten history to the remote to remove secrets from remote history:

Run these commands from the repository root (careful: this rewrites remote history):

- git push --force origin --all
- git push --force origin --tags

3. Rotate any affected credentials immediately in their provider consoles (Supabase, Firebase, Google Cloud, Stripe, etc.).

Notes about what was removed locally
- google-services.json and GoogleService-Info.plist removed from git history.
- .env.example values that contained sensitive keys were replaced with placeholders.

If you want me to force-push the cleaned history to origin, confirm and I will run the push.

After force-pushing, collaborators should re-clone the repository to avoid issues.

If you'd like, I can prepare provider-specific rotation steps (Supabase, Firebase, Google Cloud, Stripe). Reply which services you use and I'll prepare exact rotation steps.
