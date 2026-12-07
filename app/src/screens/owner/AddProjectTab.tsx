import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { api, ApiError } from '../../api';
import { Btn, Check, ErrorBox, Field, H2, Note, Row, Small } from '../../components/ui';
import { preparePhoto, PrepError, type Picked } from '../../imagePrep';
import { useApp } from '../../store';
import { fonts, RADIUS } from '../../theme';

type Problem = { message: string; settings?: boolean } | null;

function describe(e: unknown): Problem {
  if (e instanceof PrepError) return { message: e.message };
  if (e instanceof ApiError) {
    switch (e.code) {
      case 'network':
      case 'timeout':
        return { message: 'No internet connection, or it is too slow. Connect to Wi-Fi or mobile data and tap Retry.' };
      case 'too_large':
        return { message: 'A photo is larger than 3 MB. Remove it or choose a smaller one, then tap Retry.' };
      case 'unsupported_type':
        return { message: 'This photo format is not supported. Please use JPG or PNG photos.' };
      case 'wrong_pin':
      case 'locked':
        return { message: 'Your owner session has expired. Log out and log in again, then tap Retry.' };
      case 'not_configured':
        return { message: e.message };
      default:
        return { message: 'The server had a problem: ' + e.message + ' Tap Retry.' };
    }
  }
  return { message: 'Upload failed: ' + (e instanceof Error ? e.message : String(e)) + '. Tap Retry.' };
}

export function AddProjectTab() {
  const { colors, allowExternal, refreshSite, online, toast } = useApp();
  const { width } = useWindowDimensions();
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [beforeAfter, setBeforeAfter] = useState(false);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [retry, setRetry] = useState<null | (() => void)>(null);
  const [success, setSuccess] = useState('');
  const [titleErr, setTitleErr] = useState('');
  const cell = Math.floor((width - 40 - 20) / 3);

  function addAssets(assets: ImagePicker.ImagePickerAsset[]) {
    const items: Picked[] = assets.map((a, k) => ({
      key: a.assetId || a.uri + k,
      uri: a.uri,
      name: a.fileName || 'photo-' + (Date.now() + k) + '.jpg',
      size: a.fileSize,
      width: a.width,
      height: a.height,
      mimeType: a.mimeType,
    }));
    setPicked((old) => [...old, ...items.filter((n) => !old.some((o) => o.uri === n.uri))]);
    setSuccess('');
  }

  async function pickFromGallery() {
    setProblem(null);
    try {
      allowExternal();
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 30, quality: 1, exif: false });
      if (!r.canceled) addAssets(r.assets);
    } catch (e) {
      const perm = await ImagePicker.getMediaLibraryPermissionsAsync().catch(() => null);
      if (perm && !perm.granted && !perm.canAskAgain) {
        setProblem({ message: 'Photo access is turned off for TJ Industries. Allow access to photos in your phone settings, then tap Retry.', settings: true });
      } else {
        setProblem({ message: 'Could not open your photos: ' + (e instanceof Error ? e.message : String(e)) });
      }
      setRetry(() => pickFromGallery);
    }
  }

  async function takePhoto() {
    setProblem(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setProblem({ message: 'Camera permission was denied. Allow the camera for TJ Industries in your phone settings, then tap Retry.', settings: !perm.canAskAgain });
      setRetry(() => takePhoto);
      return;
    }
    try {
      allowExternal();
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9, exif: false });
      if (!r.canceled) addAssets(r.assets);
    } catch (e) {
      setProblem({ message: 'Could not open the camera: ' + (e instanceof Error ? e.message : String(e)) });
      setRetry(() => takePhoto);
    }
  }

  async function upload() {
    if (busy) return;
    setProblem(null);
    setSuccess('');
    if (!title.trim()) {
      setTitleErr('Enter the project name.');
      return;
    }
    setTitleErr('');
    if (!picked.length) {
      setProblem({ message: 'Add at least one photo.' });
      setRetry(null);
      return;
    }
    if (!online) {
      setProblem({ message: 'No internet connection. Connect to Wi-Fi or mobile data and tap Retry.' });
      setRetry(() => upload);
      return;
    }
    setBusy(true);
    const files = picked.slice();
    const uploaded: string[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setProgress('Uploading photo ' + (i + 1) + ' of ' + files.length + '…');
        const prep = await preparePhoto(files[i]);
        const r = await api.uploadPhoto(prep.name, prep.mime, prep.data);
        uploaded.push(r.photo.id);
      }
      setProgress('Saving project…');
      await api.addProject({ title: title.trim(), description: desc.trim(), photoIds: uploaded, beforeAfter });
      setTitle('');
      setDesc('');
      setBeforeAfter(false);
      setPicked([]);
      setSuccess('Project added. It is now live in the project gallery.');
      toast('Project added.', 'ok');
      refreshSite();
    } catch (e) {
      if (uploaded.length) api.deletePhotos(uploaded).catch(() => {});
      setProblem(describe(e));
      setRetry(() => upload);
    }
    setProgress('');
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <H2>Add project photos</H2>
        <Field label="Project name" value={title} onChangeText={setTitle} maxLength={100} error={titleErr} />
        <Field label="Short description (optional)" value={desc} onChangeText={setDesc} multiline maxLength={500} />

        <Text style={{ fontFamily: fonts.semi, fontSize: 14, color: colors.ink, marginBottom: 6 }}>
          Add photos (large photos are made smaller automatically), then tap Upload.
        </Text>
        <Row>
          <Btn icon="images-outline" label={picked.length ? 'Add another file' : 'Add file'} onPress={pickFromGallery} disabled={busy} />
          <Btn kind="alt" icon="camera-outline" label="Take photo" onPress={takePhoto} disabled={busy} />
        </Row>
        <Small style={{ marginTop: 8 }}>{picked.length ? picked.length + (picked.length > 1 ? ' files added' : ' file added') : 'No file added yet'}</Small>

        {picked.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            {picked.map((p) => (
              <View key={p.key} style={{ width: cell }}>
                <Image source={{ uri: p.uri }} style={{ width: cell, height: cell, borderRadius: 3, backgroundColor: colors.line }} contentFit="cover" />
                <Text numberOfLines={1} style={{ fontSize: 12, color: colors.mute, fontFamily: fonts.body }}>
                  {p.name}
                </Text>
                <Pressable
                  onPress={() => setPicked((l) => l.filter((x) => x.key !== p.key))}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={'Remove ' + p.name}
                  hitSlop={8}
                  style={{ position: 'absolute', top: 4, right: 4, backgroundColor: colors.ink, borderRadius: 3, paddingHorizontal: 8, paddingVertical: 1 }}
                >
                  <Text style={{ color: colors.bg, fontSize: 16, fontFamily: fonts.semi }}>×</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {picked.length >= 2 ? (
          <View style={{ marginTop: 14 }}>
            <Check checked={beforeAfter} onChange={setBeforeAfter} label="The first two photos are a before / after pair (shows the comparison slider)" />
          </View>
        ) : null}

        <Btn label="Upload" icon="cloud-upload-outline" busy={busy} onPress={upload} style={{ marginTop: 16 }} />
        {progress ? <Note text={progress} /> : null}
        {success ? <Note ok text={success} /> : null}
        {problem ? (
          <ErrorBox
            message={problem.message}
            onRetry={retry ?? undefined}
            extra={problem.settings ? <Btn small kind="alt" label="Open settings" onPress={() => Linking.openSettings()} /> : null}
          />
        ) : null}
        <View style={{ height: 8, borderBottomWidth: 1, borderBottomColor: colors.line, marginTop: 24, borderRadius: RADIUS }} />
        <Small style={{ marginTop: 12 }}>Photos are saved in the “TJ Industries Projects” folder in your Google Drive and appear on Home, Projects and the website.</Small>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
