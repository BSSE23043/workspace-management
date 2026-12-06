import { Alert } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

export const captureAttendancePhoto = (onCaptured) => {
  launchCamera(
    {
      mediaType: 'photo',
      cameraType: 'front',
      saveToPhotos: false,
      includeBase64: true,
      quality: 0.7,
      maxWidth: 1280,
      maxHeight: 1280,
    },
    (response) => {
      if (response.didCancel) return;
      if (response.errorCode) {
        Alert.alert(
          'Camera Unavailable',
          response.errorMessage || 'Could not open the camera.'
        );
        return;
      }

      const asset = response.assets && response.assets[0];
      if (!asset?.uri || !asset.base64) {
        Alert.alert('Photo Unavailable', 'The camera did not return a usable photo.');
        return;
      }
      onCaptured({ uri: asset.uri, base64: asset.base64 });
    }
  );
};

// Opens the phone's photo gallery and lets the user pick a SINGLE picture
// (no videos). Once a photo is chosen we hand its local file URI back through
// onPicked so the caller can save it as the profile picture (DP). The <Image>
// that renders it scales the photo to fit the circular DP frame automatically.
export const pickProfilePictureFromGallery = (onPicked) => {
  launchImageLibrary(
    {
      mediaType: 'photo', // photos only, never video
      selectionLimit: 1, // one picture at a time
    },
    (response) => {
      if (response.didCancel) {
        return;
      }
      if (response.errorCode) {
        Alert.alert(
          'Gallery Unavailable',
          response.errorMessage || 'Could not open the photo gallery.'
        );
        return;
      }
      const asset = response.assets && response.assets[0];
      if (asset && asset.uri && onPicked) {
        onPicked(asset.uri);
      }
    }
  );
};

export default pickProfilePictureFromGallery;
