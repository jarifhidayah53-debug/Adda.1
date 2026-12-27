import type { Timestamp } from 'firebase/firestore';

export interface MemberProfile {
  uid: string;
  displayName: string;
  avatarUrl: string;
  avatarData: string;
  avatarColor: string;
  bio: string;
  statusText: string;
  isPublic: boolean;
  isOnline: boolean;
  lastSeen: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type MessageType = 'text' | 'voice' | 'image' | 'video';

export interface ChatMessage {
  id: string;
  roomId: 'adda-main';
  senderId: string;
  senderName: string;
  senderAvatarColor: string;
  type: MessageType;
  text: string;
  voiceDurationSec: number;
  voiceMimeType: string;
  mediaMimeType?: string;
  mediaChunkCount?: number;
  mediaFileName?: string;
  mentionedUids?: string[];
  replyToId: string;
  replyToName: string;
  replyToPreview: string;
  createdAt: Timestamp | null;
}

export interface VoiceClip {
  id: string;
  roomId: 'adda-main';
  senderId: string;
  mimeType: string;
  durationSec: number;
  audioBase64: string;
  createdAt: Timestamp | null;
}

export interface MediaClip {
  id: string;
  roomId: 'adda-main';
  senderId: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  fileName: string;
  chunkCount: number;
  sizeBytes: number;
  createdAt: Timestamp | null;
}

export interface MediaChunk {
  index: number;
  senderId: string;
  data: string;
  createdAt: Timestamp | null;
}

export interface PreparedMedia {
  mediaType: 'image' | 'video';
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  chunks: string[];
  previewUrl: string;
}

export interface ReplyTarget {
  id: string;
  senderName: string;
  preview: string;
}

export interface AppRelease {
  id: 'release';
  latestVersionCode: number;
  latestVersionName: string;
  downloadUrl: string;
  releaseNotes: string;
  forceUpdate: boolean;
  updatedBy: string;
  updatedAt: Timestamp | null;
}
