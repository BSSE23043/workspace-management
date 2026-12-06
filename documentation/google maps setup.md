# Google Maps setup (Admin → Company Profile geofence picker)

The Company Admin picks the real main-campus coordinates on Google Maps
(`src/components/common/MapLocationPickerModal.js`, opened from
`CompanyProfileScreen`). It uses `react-native-maps` with the Google provider,
so the app needs a **Maps SDK for Android** API key.

## 1. Create the key (once per team)

1. Open <https://console.cloud.google.com/> → create/select a project.
2. **APIs & Services → Library** → enable **Maps SDK for Android**.
   (Billing must be enabled on the project; the SDK itself has a free tier
   that a course project will not exceed.)
3. **APIs & Services → Credentials → Create credentials → API key**.
4. Recommended: restrict the key to **Android apps** with
   - package name: `com.workspacemanagement`
   - SHA-1 of the debug keystore. Get it with:

     ```powershell
     cd workspaceManagement_frontend\android
     .\gradlew signingReport
     ```

     (look for `Variant: debug` → `SHA1`).

## 2. Give the key to the build (never commit it)

Add this line to `workspaceManagement_frontend/android/local.properties`
(create the file if it does not exist — it is gitignored):

```properties
GOOGLE_MAPS_API_KEY=AIza...your key...
```

Alternatively set a `GOOGLE_MAPS_API_KEY` environment variable before building.
`android/app/build.gradle` reads it and injects it into `AndroidManifest.xml`
(`com.google.android.geo.API_KEY`).

Then rebuild the native app (a Metro reload is not enough):

```powershell
cd workspaceManagement_frontend
npm install
npm run android
```

## 3. Using the picker

Admin → Dashboard → *Workplace, Geofence & Policy Setup* → tap the map preview
or **Pick Location on Google Maps**:

- tap anywhere, tap a named place, or drag the pin to set the campus centre;
- **Use My Location** drops the pin at the device's GPS fix (asks for location
  permission; on the emulator set a location in *Extended controls → Location*);
- switch Map / Satellite / Hybrid to line the pin up with the real building;
- edit the radius — the blue circle is drawn to scale;
- **Use This Location** fills Latitude/Longitude/Radius (6 decimals ≈ 0.1 m),
  then **Save Configuration** writes them to MySQL (`companies.geofence_lat/lng/radius_m`),
  which the employee check-in geofence uses.

**Blank grey map?** The key is missing/wrong, the Maps SDK for Android is not
enabled, or the SHA-1/package restriction does not match the build.
