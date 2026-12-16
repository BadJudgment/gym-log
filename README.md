# Gym Log

A workout logger built around gym machines. Swap any exercise between its machine, cable, Smith, dumbbell, barbell or bodyweight version mid-workout and still log it. Follow a training split that rotates exercises so you don't get stuck in a rut, and keep each other on track with friends.

It's a web app you install on your phone (a PWA). There's no App Store and nothing to pay Apple for.

## What's in it

- **Workouts:** progressive-overload targets, a rest timer and a ⇄ Swap button on every exercise.
- **Plans:** splits for 2–6 days a week. Extra exercises rotate weekly; main lifts and their machine change every 4 weeks.
- **Progress:** strength charts per exercise version, weekly volume, PRs and streaks.
- **Friends:** add by username or invite link, weekly goal progress, a feed of workouts with 🔥 💪 👏 reactions, and one nudge per friend per day.
- **Achievements:** 34 badges for milestones, streaks, PRs, total weight lifted, trying new exercise versions and more. They're worked out from your history, and friends see them in the feed and on your profile.
- **Exercise diagrams:** every built-in exercise has a placard-style drawing (faded start, solid finish), the other names gyms use for it, and a short how-to. Tap the picture on an exercise, the ? in the swap list, or any version under More. Search finds other names too, so "pec deck" or "VKR" works.
- **Privacy:** friends see exercise names, set counts and PRs. Weights and reps are visible only if you allow it under More → Account.
- **Offline:** logs without signal and syncs when you're back online.
- **Account deletion:** delete your account and data from inside the app.

## One-time setup

### 1. Database (Supabase, free)
1. Create a project at [supabase.com](https://supabase.com) → **New project**.
2. Open **SQL Editor** → **New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
3. **Authentication → Sign In / Providers → Email:** for a group of friends, turn **Confirm email** off. Supabase's built-in email only sends a few messages an hour, and turning this off lets people sign up instantly. Password-reset emails still work.
4. **Authentication → URL Configuration:** set **Site URL** to your app's address (step 2 below), for example `https://YOUR-NAME.github.io/gym-log/`. Add the same address under **Redirect URLs**.
5. **Project Settings → API:** copy the **Project URL** and the **anon public** key. The anon key is meant to be public; the security rules in `schema.sql` protect the data.

Free Supabase projects pause after about a week with no activity. Regular use keeps the project awake, and a paused project can be restored from the dashboard.

### 2. Hosting (GitHub Pages, free)
1. In this repository: **Settings → Secrets and variables → Actions → Variables**. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` with the values from step 1.5.
2. **Settings → Pages → Build and deployment → Source:** choose **GitHub Actions**.
3. Push to `main`, or run the **Deploy to GitHub Pages** workflow by hand. The app goes live at `https://YOUR-NAME.github.io/gym-log/`.

### 3. Install it on a phone
- **iPhone:** open the link in **Safari** → tap **Share** → **Add to Home Screen**.
- **Android:** open it in Chrome → menu → **Install app**.

Send friends your invite link from the Friends tab. It opens the app with your username filled in.

### Bringing over your old log
In the old Claude version, go to **Exercises → Copy my data**. In the new app, go to **More → Import data**, paste, and you're done. Sign in, and your workouts upload to your account.

## Development

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL and anon key
npm run dev
```

`npm run test:db` checks the database security rules against a throwaway Postgres: strangers can't see workouts, only the person asked can accept a request, hidden weights stay hidden, and deleting an account removes everything. It needs Postgres installed locally.

### Layout
- `src/data.js`: exercise library, templates and training splits
- `src/app.js`: the app (views, logging, progression, plans, friends)
- `src/cloud.js`: everything that talks to Supabase
- `supabase/schema.sql`: tables and security rules
- `public/sw.js`, `public/manifest.webmanifest`: install and offline support

## Next up
- Push notifications for nudges and friends' workouts. iPhones support these for home-screen apps; it needs a small Supabase Edge Function to send them.
