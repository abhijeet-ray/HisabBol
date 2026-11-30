# Hackathon submission checklist

Based on the build requirements supplied by the team: one submission by 30 November 2026, 11:59 PM IST. A public GitHub repository, a public/unlisted YouTube demo (maximum 3 minutes), and a PDF pitch deck are mandatory. A live link is optional. Review the organizer's current submission instructions before submitting.

## Repository preparation

- [ ] Extract the final source archive and work in the directory containing `docker-compose.yml`.
- [ ] Create an empty public repository named `HisabBol` (do not initialize it with a README, license or gitignore if pushing this package).
- [ ] Review source and documentation; add only real screenshots captured from the current version, if desired.
- [ ] Confirm compliance with the organizer's authorship and AI-assistance rules. The source has more than 300 physical application lines, but line count alone does not establish compliance.
- [ ] Check staged files: no secrets, `.env`, SQLite databases, private backups, customer records or ZIP files. The included `.gitignore` is a safeguard, not a replacement for review.
- [ ] Push the source files to the public repository root (not just the ZIP or a nested folder).
- [ ] Open the repository in a signed-out/incognito browser. Verify Dockerfile, Compose, `.env.example` and README are visible.

## Push from Windows PowerShell

If Git is missing, install Git for Windows: https://git-scm.com/download/win. Open a terminal in the extracted project root.

```powershell
git --version
Get-ChildItem -Force
# Only if this folder is not already a Git repository:
git init -b main
# Only if your Git identity is not configured:
git config user.name "YOUR NAME"
git config user.email "YOUR GITHUB EMAIL OR NOREPLY EMAIL"
git add .
git status --short
git diff --cached --stat
git commit -m "Release HisabBol V7.4 hackathon prototype"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/HisabBol.git
git push -u origin main
```

Replace the placeholders with your own information. Use the GitHub browser sign-in prompt if Git Credential Manager opens. If `origin` already exists, inspect `git remote -v` and use `git remote set-url origin https://github.com/YOUR_USERNAME/HisabBol.git` only if you intend to change it. Do not force-push or overwrite existing team work; integrate existing history if the repository is not empty.

## Independent clean-clone verification

On a teammate's machine with Docker installed (replace the URL):

```bash
git clone https://github.com/YOUR_USERNAME/HisabBol.git
cd HisabBol
docker compose up --build
```

Open http://localhost:8000 and test the practice workspace without creating an `.env` file or using any keys. Confirm an entry, stop using `docker compose down`, start again and check persistence. If port 8000 is occupied, stop the previous app first. Do not use `down -v` during the persistence test.

## Video and deck

- [ ] YouTube video is public or unlisted and <= 3 minutes; show working voice workflows and honest fallbacks.
- [ ] PDF deck has selectable text covering problem/solution, target users/market, dependencies and failure/cost strategy, and launch plan.
- [ ] Label pilot targets and automated transcript tests accurately; do not present them as measured user outcomes or speech accuracy.
- [ ] Verify all links and the PDF from a signed-out browser/device.
- [ ] Optional live link is not needed; do not delay the mandatory submission for it. This prototype is unauthenticated and should only use fictional data.
- [ ] Submit once after checking the final version and all deliverables.
