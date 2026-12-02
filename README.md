# SpotiMaps

## Overview

SpotiMaps is a music-tracking application that connects Spotify listening
history with users' locations. By matching songs to GPS coordinates using
timestamps, SpotiMaps creates an interactive, genre-colored map showing
where users listen to their favorite music.

## Project status

The current app includes an Expo frontend, Supabase email/password
authentication, Spotify OAuth and account linking, database migrations
for user profiles and listening history, GPS tracking, and Spotify
listening-history retrieval.

The application now retrieves actual Spotify listening history and matches
songs with recorded GPS coordinates, allowing users to visualize their
own listening activity rather than hardcoded sample data.

The app also supports friend searches, friend requests, friend map viewing,
privacy settings, genre-colored map markers, and map image sharing.

See the [weekly reports](./reports/) for the team's latest progress
and plans.

## Operational Use Case

### Viewing the Map

**Status: Operational with Real User Data**

1. The user opens SpotiMaps and logs in using Supabase authentication.
2. The user connects their authorized Spotify account through Spotify OAuth.
3. The application links their Spotify account to their Supabase profile.
4. The user grants location permissions.
5. The user listens to music through Spotify while location tracking is enabled.
6. The application retrieves Spotify listening history and matches songs
   with recorded GPS coordinates.
7. The user navigates to the Map tab.
8. The map displays songs associated with recorded locations, allowing
   users to visualize their listening history.
9. The user can select map markers to view additional listening information.

The map now uses actual user listening and location data. Songs without
corresponding GPS coordinates may not appear on the map.

## Repository structure

- `frontend/` - Expo / React Native application
- `frontend/src/components/` - reusable user interface components
- `frontend/src/screens/` - application screens
- `frontend/src/services/` - authentication, Spotify, location, and backend services
- `frontend/src/utils/` - shared utility functions
- `frontend/__tests__/` - Jest and React Native tests
- `frontend/tests/` - Node.js unit and service tests
- `supabase/migrations/` - versioned PostgreSQL schema changes
- `reports/` - weekly progress reports and plans
- `.github/workflows/ci.yml` - automated tests on pushes and pull requests
- `coding-guidelines.md` - development and coding guidelines

## Requirements

**Important: SpotiMaps currently only supports macOS with an iOS Simulator
or a physical iPhone. Windows, Linux, Android, and web browsers are not
currently supported.**

The following are required to run the application:

- macOS.
- Git.
- Node.js 22.18 or newer in the Node 22 release line, with npm.
- Xcode.
- Xcode Command Line Tools.
- An installed iOS Simulator runtime or a physical iPhone.
- CocoaPods, if required for native iOS dependencies.
- Docker Desktop (only required to run Supabase locally).
- A Spotify account authorized by the SpotiMaps development team.
- A custom Expo development build.

SpotiMaps cannot be run using Expo Go because the application uses native
functionality and a custom URL scheme required for Spotify authentication.

Although Expo may display options for Android and web, these platforms
are not currently supported by the application

A physical iPhone is recommended when testing real world GPS tracking

## Spotify API access

SpotiMaps currently uses the Spotify API in Development Mode. Only Spotify
accounts authorized by the development team can connect to the application.

Before attempting to connect your Spotify account, email a member of the
SpotiMaps development team with the following information:

- Your name
- The email address associated with your Spotify account

A team member will add your account to the Spotify Developer Dashboard
and notify you once access has been granted.

You may continue with the installation process while awaiting approval.
However, Spotify authentication and listening-history retrieval will not
work until your Spotify account has been authorized.

## Installation and setup

### Step 1: Install prerequisites

Make sure all requirements listed above are installed.

Open Xcode at least once and complete any additional installation prompts.

To verify that Node.js and npm are installed, run:

```sh
node -v
npm -v
```

If Xcode Command Line Tools are not installed, run:

```sh
xcode-select --install
```

Make sure an iOS Simulator runtime is installed through Xcode if you
intend to use a simulator.

### Step 2: Clone the repository

Open Terminal and run:

```sh
git clone https://github.com/ujenniee/SpotiMaps.git
cd SpotiMaps
```

You should now be in the root directory of the repository.

### Step 3: Install dependencies

From the repository root, install the Supabase CLI dependency:

```sh
npm ci
```

Then navigate to the frontend directory and install the application
dependencies:

```sh
cd frontend
npm ci
```

The root `package.json` provides the Supabase CLI; the app's scripts and
dependencies are in `frontend/package.json`.

If `npm ci` fails because `package.json` and `package-lock.json` are not
in sync, run the following command in the directory where the error occurred:

```sh
npm install
```

Once installation is complete, continue with the setup instructions.

### Step 4: Configure Supabase and environment variables

The app uses one Supabase project for authentication and its PostgreSQL
database. Email/password login is handled through Supabase Auth, while
Spotify authentication is handled separately through Spotify OAuth.

- Supabase Auth owns credentials and user identity in `auth.users`.
- `public.profiles` stores app-facing profile data, location tracking,
  and map visibility preferences.
- `public.listening_history` stores Spotify plays associated with
  authenticated users.
- Additional database migrations support GPS tracking, song-location
  matching, friend requests, and map visibility.
- Row-level security policies regulate access to user data.
- The Expo app connects with the project's URL and public anon key.

While inside the `frontend/` directory, create a `.env` file:

```sh
touch .env
```

Open `frontend/.env` and add the following environment variables:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=your-supabase-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
EXPO_PUBLIC_SPOTIFY_CLIENT_ID=your-spotify-client-id
```

Replace the placeholder values with the appropriate project configuration.

Reviewers and testers should contact the SpotiMaps development team to
obtain the approved environment configuration.

Using the team's hosted Supabase project is recommended for testing the
application. Docker and a local Supabase instance are not required when
using the hosted project.

### Step 5: Create a development build

**A custom Expo development build is required to run SpotiMaps.
Do not use Expo Go.**

SpotiMaps uses a custom URL scheme (`spotimaps://`) that Expo Go cannot
register.

Choose one of the following methods to install the development build.

#### Option A: iOS Simulator

From the `frontend/` directory, run:

```sh
npx expo run:ios
```

This command generates the native project files when needed, builds the
application, installs it on the iOS Simulator, and starts the Expo
development server.

The initial build may take longer because Xcode needs to compile native
dependencies.

#### Option B: Physical iPhone

1. Connect your iPhone to your Mac using a USB cable.
2. Unlock your iPhone and trust the computer if prompted.
3. Enable Developer Mode on your iPhone if required.
4. Make sure Xcode recognizes your device.
5. From the `frontend/` directory, run:

   ```sh
   npx expo run:ios --device
   ```

6. Select your iPhone from the available devices.

Apple development signing may be required when installing the application
on a physical iPhone. If a signing error occurs, open the generated iOS
project in Xcode and configure Signing & Capabilities.

### Step 6: Run the app

Once the development build has been installed, run the following command
from the `frontend/` directory:

```sh
npx expo start --dev-client
```

If the development server is already running from Step 5, you do not
need to run this command again.

For an iOS Simulator:

1. Press `i` in the Expo terminal to open the application.
2. Wait for the application to load.

For a physical iPhone:

1. Make sure your Mac and iPhone are connected to the same network.
2. Open the installed SpotiMaps development build.
3. Connect to the running Expo development server.

**Keep the Expo development server running while using the application.
Closing the terminal or stopping the server may prevent the app from loading.**

After the initial installation, you do not need to rebuild the application
every time you use it. A new development build is generally only required
when native dependencies or native configurations change.

## Running the app after initial setup

For future sessions, navigate to the `SpotiMaps/frontend/` directory and run:

```sh
npx expo start --dev-client
```

Open the previously installed development build on your physical iPhone
or press `i` in the Expo terminal to open the iOS Simulator.

Make sure the development server remains running.

## Configure Supabase locally (optional)

This section is intended for developers who wish to run Supabase locally.
Reviewers using the team's hosted Supabase project can skip this section.

1. Make sure Docker is running, then from the repository root run:

   ```sh
   npx supabase start
   npx supabase status
   ```

   The local stack applies the migrations in `supabase/migrations/`.
   Copy the API URL and anon key shown by `supabase status` into
   `frontend/.env`, for example:

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-local-anon-key
   EXPO_PUBLIC_SPOTIFY_CLIENT_ID=your-spotify-client-id
   ```

2. Additional Spotify OAuth configuration, Supabase Edge Function setup,
   and backend secrets may be required for the full application to work.
   Contact the development team for the appropriate configuration.

3. Keep the local Supabase stack running while using the app. To stop it
   later, run the following command from the repository root:

   ```sh
   npx supabase stop
   ```

The localhost API URL is intended for use on your Mac or iOS Simulator.
A physical iPhone requires a network-accessible backend URL.

For a hosted Supabase project, use its project URL and public anon key
instead. Apply migrations using the team's approved project and credentials;
do not point local development commands at production data.

## User Manual

### Creating an account and logging in

1. Open the SpotiMaps application.
2. Select the account creation option on the login screen.
3. Enter your email address and password.
4. Complete email verification if prompted.
5. Log in using your registered credentials.

SpotiMaps authentication and Spotify authentication are separate processes.

### Connecting your Spotify account

Before connecting your Spotify account, make sure the development team
has confirmed that your account has been authorized.

1. Log in to SpotiMaps.
2. Select **Connect with Spotify**.
3. Log in using your authorized Spotify account.
4. Review and approve the requested permissions.
5. Allow Spotify to redirect you back to SpotiMaps.

Once connected, the application can retrieve your Spotify listening history.

If your account has not been authorized, Spotify authentication will
not work. Refer to the Spotify API access section above.

### Granting location permissions

1. Proceed to the location permission screen.
2. Grant location access when prompted.
3. Enable additional location permissions when necessary for background
   tracking.
4. Continue into the application.

Location permissions are required to associate listening activity with
GPS coordinates.

If location access was previously denied, open your iPhone's Settings,
navigate to Privacy & Security > Location Services > SpotiMaps, and
enable the appropriate permissions.

### Viewing your music map

1. Make sure your Spotify account is connected.
2. Make sure location tracking is enabled.
3. Listen to music through Spotify while SpotiMaps has access to your location.
4. Navigate to the Map tab.
5. Zoom in, zoom out, or move around the map to explore listening locations.
6. Select a map marker to view songs associated with that location.

Map markers are color-coded by genre to help users identify different
listening patterns.

New users may initially see an empty map because SpotiMaps requires
corresponding Spotify listening-history and GPS data.

Songs played before location tracking was enabled may not appear on
the map because Spotify does not provide historical GPS coordinates.

### Viewing song details

1. Navigate to the Map tab.
2. Select a location marker.
3. Browse the songs associated with that location.
4. Select a song to view additional listening information.

Song information may include the song title, artist, genre, and
listening activity.

### Adding and viewing friends

1. Navigate to the Friends tab.
2. Search for another SpotiMaps user.
3. Send a friend request.
4. Once the request has been accepted, select the friend from your
   friends list.
5. View their music map if their privacy settings permit access.

Users can also manage incoming and outgoing friend requests.

### Sharing your map

1. Navigate to the Map tab.
2. Select the map sharing option.
3. Review the generated map image and available sharing options.
4. Save or share the image using the available device options.

Review your map before sharing, as it may contain sensitive location
information.

### Managing settings and privacy

Navigate to the Settings or Privacy screen to manage available
account preferences, including:

- Location tracking preferences.
- Map visibility preferences.
- Spotify account connection.
- Account and profile information.
- Logout functionality.

Users can also manage location permissions through their iPhone's
system settings.

### On-the-Go tracking

The On-the-Go feature allows users to visualize their listening activity
along a traveled route using genre-colored lines.

1. Make sure Spotify is connected and location tracking is enabled.
2. Navigate to the On-the-Go tab.
3. Select **Start Tracking**.
4. Listen to music through Spotify while traveling.
5. Stop tracking when finished.
6. View the recorded route, with colored lines representing the
   genres listened to throughout the journey.
7. Refer to the Genre Key to identify each genre.
8. Select **Share map** to preview and share an image of the route and
   its Genre Key using the available device options.

Review the image before sharing, as the route contains location information.

## Known limitations

- SpotiMaps currently only supports macOS-based development with an
  iOS Simulator or physical iPhone
- Windows, Linux, Android, and web browsers are not supported
- Expo Go cannot be used to run the application
- Spotify accounts must be manually authorized by the development team
- Songs without corresponding GPS data may not appear on the map
- iOS Simulators use simulated locations and may not accurately represent
  real-world GPS tracking
- Spotify listening-history synchronization may not occur immediately
- Some songs may have missing or inaccurate genre classifications

## Troubleshooting

### npm ci fails due to missing dependencies

If you encounter an error similar to:

```text
npm ci can only install packages when your package.json
and package-lock.json are in sync.

Missing: @testing-library/react-native@14.1.0 from lock file
```

Run the following command in the directory where the error occurred:

```sh
npm install
```

This updates the local dependency installation and lock file.

Developers should review and commit corrected lock files when changing
dependencies to prevent this issue from affecting future installations.

### No development build installed

SpotiMaps cannot be run through Expo Go.

From the `frontend/` directory, create and install a development build:

```sh
npx expo run:ios
```

For a physical iPhone, run:

```sh
npx expo run:ios --device
```

Once the development build is installed, start the development server
if it is not already running:

```sh
npx expo start --dev-client
```

### Windows or Android build fails

Attempting to build SpotiMaps on Windows or Android may produce Gradle
or Android SDK errors, such as:

```text
SDK location not found.
Define a valid SDK location with an ANDROID_HOME
environment variable or by setting the sdk.dir path.
```

Windows and Android are not currently supported development platforms
for SpotiMaps.

Please use a Mac with Xcode and an iOS Simulator or physical iPhone
to run the application.

### Xcode build fails

If the native iOS build fails:

- Open Xcode and complete any pending installation prompts.
- Verify that an iOS Simulator runtime is installed.
- Verify that Xcode Command Line Tools are installed.
- Make sure your Mac has sufficient available storage.
- Check Apple development signing when using a physical iPhone.
- Make sure Developer Mode is enabled on your physical iPhone if required.

After resolving the issue, retry the appropriate development build command.

### Map is empty or songs are not appearing

- Verify that your Spotify account is connected.
- Make sure location permissions and tracking are enabled.
- Confirm that you have recently listened to music through Spotify.
- Allow time for listening-history and GPS data to synchronize.
- Reopen the application or Map tab.
- Consider using a physical iPhone for real-world GPS testing.

Songs without corresponding recorded location data may not appear
on the map.

## Test

From `frontend/`, run the same automated test command used by CI:

```sh
npm test -- --ci
```

This runs the Node tests (`npm run test:node`) and Jest/React Native tests
(`npm run test:jest`). The Node tests require Node 22.18 or newer.

To run the Node tests separately:

```sh
npm run test:node
```

To run the Jest tests separately:

```sh
npm run test:jest
```

To run the TypeScript type check locally:

```sh
npx tsc --noEmit
```

GitHub Actions uses Node 22, runs `npm ci`, and runs `npm test -- --ci`
on pushes and pull requests targeting `main`.

## Adding a new test case

Developers should add or update automated tests when introducing new
features or fixing existing bugs.

SpotiMaps uses two testing frameworks:

- Jest for React Native components, screens, and user interactions.
- Node.js's built-in testing framework for utility functions and services.

### Adding a Jest test

1. Navigate to `frontend/__tests__/`.
2. Identify an existing test file related to the feature, or create a
   new file using the naming convention `ComponentName.test.tsx` or
   `ServiceName.test.ts`.
3. Import the component or function being tested.
4. Define the expected behavior.
5. Mock external dependencies when necessary.
6. Run the test and verify that it passes.

The following example is based on the existing ActionButton test:

```tsx
import renderer, { act } from 'react-test-renderer';
import ActionButton from '../src/components/ActionButton';

test('calls onPress when the action button is pressed', () => {
  const onPress = jest.fn();
  let component: renderer.ReactTestRenderer;

  act(() => {
    component = renderer.create(
      <ActionButton
        label="Continue"
        onPress={onPress}
        testID="custom-button"
      />
    );
  });

  act(() => {
    component.root.findByProps({
      testID: 'custom-button'
    }).props.onPress();
  });

  expect(onPress).toHaveBeenCalledTimes(1);
});
```

This test verifies that pressing the ActionButton triggers its assigned
callback exactly once.

Additional examples can be found in:

- `frontend/__tests__/ActionButton.test.tsx`
- `frontend/__tests__/MapScreen.test.tsx`
- `frontend/__tests__/FriendScreen.test.tsx`
- `frontend/__tests__/login.test.tsx`

To run a specific Jest test file from `frontend/`:

```sh
npm run test:jest -- ActionButton.test.tsx
```

### Adding a Node.js test

1. Navigate to `frontend/tests/`.
2. Create a new file using the naming convention `feature-name.test.cjs`,
   or add a test to an existing relevant file.
3. Import Node.js's testing and assertion modules.
4. Import the function being tested.
5. Provide test inputs and assert the expected output.

The following example is based on the existing genre classification tests:

```js
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getGenreFamily } = require('../src/theme.ts');

test('maps unknown genres to Other', () => {
  assert.equal(getGenreFamily('unmapped genre'), 'Other');
  assert.equal(getGenreFamily(null), 'Other');
});
```

This test verifies that unknown or missing music genres are assigned
to the Other category.

Additional examples can be found in:

- `frontend/tests/genre-colors.test.cjs`
- `frontend/tests/map-data-service.test.cjs`
- `frontend/tests/spotify-history.test.cjs`
- `frontend/tests/privacy-settings-service.test.cjs`

To run a specific Node.js test file from `frontend/`:

```sh
node --experimental-strip-types --test tests/genre-colors.test.cjs
```

### Testing guidelines

When creating new tests:

- Use descriptive test names that explain the expected behavior.
- Test normal behavior, edge cases, and invalid inputs when applicable.
- Mock external APIs and services when appropriate.
- Do not use real user credentials or sensitive personal information.
- Ensure tests can run independently.
- Add regression tests when fixing bugs whenever possible.
- Run the full test suite before submitting a pull request.

### Manual testing

Some functionality, including Spotify authentication and physical
GPS tracking, may require manual testing.

Use the following template when documenting manual test cases:

```text
Test Case Name:

Feature Being Tested:

Preconditions:

Steps to Reproduce:
1.
2.
3.

Expected Result:

Actual Result:

Status: Pass / Fail
```

## Reporting bugs

If you encounter a bug or unexpected behavior while using SpotiMaps,
please report it through our
[GitHub Issue Tracker](https://github.com/ujenniee/SpotiMaps/issues).

Before submitting a new issue, check whether the problem has already
been reported.

Please include the following information:

- A descriptive title.
- A brief description of the problem.
- Steps to reproduce the issue.
- Expected behavior.
- Actual behavior.
- Screenshots or screen recordings, if applicable.
- Your macOS and iOS versions.
- Whether you are using a physical iPhone or an iOS Simulator.
- Relevant error messages or terminal output.

[Submit a new bug report](https://github.com/ujenniee/SpotiMaps/issues/new).

## Keeping project documentation current

Treat this README as the source of truth for getting a fresh checkout running.
When a change affects dependencies, environment variables, build/run commands,
tests, Supabase migrations, or CI, update the corresponding instructions in
the same change and verify them from the documented working directory.

Keep the weekly reports focused on progress, completed work, blockers, and
next steps. Update the project status and user manual when a major flow
becomes usable or a stated limitation changes.

Do not document planned features as implemented.

Developers should verify installation instructions from a fresh checkout
whenever possible to ensure new users can follow the setup independently.

## Project documentation

The team's living document contains the proposal, requirements, use cases,
and technical plans.

[SpotiMaps Living Document](https://docs.google.com/document/d/1Cl6B0zDl8BeFt6KHLBx0HJFWDZn0Jm3kjM20igtxUGI/edit?tab=t.b2b15vxtdlae)

[Weekly Reports](./reports/)

[Coding Guidelines](./coding-guidelines.md)

[GitHub Issue Tracker](https://github.com/ujenniee/SpotiMaps/issues)

## Team

- Aidan Bucerzan — Backend
- Jennie Ung — Backend
- Emily Phan — Frontend
- Kairo Montes-Escamilla — Frontend
- Harley Zhu — Frontend/Backend