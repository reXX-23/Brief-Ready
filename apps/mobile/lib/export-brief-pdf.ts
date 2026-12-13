import type { Brief } from '@repo/core';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';
import { briefPdfHtml } from './brief-pdf-html';

async function fontData(moduleId: number) {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  if (!asset.localUri) throw new Error('Could not load PDF font.');
  return FileSystem.readAsStringAsync(asset.localUri, { encoding: FileSystem.EncodingType.Base64 });
}

export async function exportBriefPdf(brief: Brief) {
  const [regular, semibold] = await Promise.all([
    fontData(require('../assets/fonts/dazzed-regular.ttf')),
    fontData(require('../assets/fonts/dazzed-semibold.ttf')),
  ]);
  const { uri } = await Print.printToFileAsync({
    html: briefPdfHtml(brief, { regular, semibold }),
    width: 595.28,
    height: 841.89,
    margins: { top: 51, right: 51, bottom: 57, left: 51 },
  });
  const slug =
    brief.title
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'project';
  const fileName = `${slug}-brief.pdf`;
  const directory = FileSystem.cacheDirectory;
  if (!directory) throw new Error('Could not access the export directory.');
  // Isolate each export to avoid collisions between briefs or repeated exports.
  const exportDirectory = `${directory}brief-pdf-${Date.now()}/`;
  await FileSystem.makeDirectoryAsync(exportDirectory, { intermediates: true });
  const fileUri = `${exportDirectory}${fileName}`;
  await FileSystem.moveAsync({ from: uri, to: fileUri });

  if (Platform.OS === 'android') {
    const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!permission.granted) return;
    const base64 = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const destination = await FileSystem.StorageAccessFramework.createFileAsync(
      permission.directoryUri,
      `${slug}-brief`,
      'application/pdf'
    );
    await FileSystem.writeAsStringAsync(destination, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    Alert.alert('PDF saved', `${fileName} was saved to your selected folder.`);
    return;
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is unavailable.');
  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Save or share your brief PDF',
  });
}
