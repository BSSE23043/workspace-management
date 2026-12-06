// Firebase / Firestore client configuration.
//
// React Native Firebase reads the native Firebase options from
// android/app/google-services.json at build time, so no API keys or project
// IDs need to be duplicated here.

import { getFirestore, doc, getDocFromServer } from '@react-native-firebase/firestore';

export const db = getFirestore();

/**
 * Verifies that the app can reach Cloud Firestore.
 *
 * A successful read, or a permission-denied response, proves the client has a
 * valid Firebase project and can talk to Firestore. Permission-denied is
 * expected when the database has not granted this test path read access.
 */
export async function checkFirestoreConnection() {
  try {
    const snapshot = await getDocFromServer(doc(db, 'system', 'connection-check'));
    return {
      connected: true,
      exists: snapshot.exists(),
    };
  } catch (error) {
    if (error?.code === 'firestore/permission-denied') {
      return {
        connected: true,
        permissionDenied: true,
      };
    }

    return {
      connected: false,
      code: error?.code ?? 'unknown',
      message: error?.message ?? String(error),
    };
  }
}

export default db;
