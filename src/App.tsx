import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowDown,
  Loader2,
  Moon,
  Sun,
  WifiOff,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  IS_NATIVE_APK,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  APP_VERSION_CODE,
  GUEST_NAME_STORAGE_KEY,
  PRESENCE_ACTIVE_WINDOW_MS,
  PRESENCE_HEARTBEAT_MS,
  ROOM_ID,
  VALIDATION,
  formatDayLabel,
  generateDocId,
  isAdminEmail,
  pickAvatarColor,
  toBengaliNumber,
} from './lib/constants';
import type { AppRelease, ChatMessage, MemberProfile, PreparedMedia, ReplyTarget } from './lib/types';
import { extractMentionedUids } from './lib/media';
import { useTheme } from './hooks/useTheme';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { AuthGate } from './components/AuthGate';
import { MembersPanel } from './components/MembersPanel';
import { MessageBubble } from './components/MessageBubble';
import { Composer } from './components/Composer';
import { ProfileModal } from './components/ProfileModal';
import { Avatar } from './components/Avatar';
import { UpdatePromptModal } from './components/UpdatePromptModal';
import { UpdateManagerModal } from './components/UpdateManagerModal';

function formatAuthError(code: string): string {
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'লগইন উইন্ডোটি বন্ধ হয়ে গেছে। আবার চেষ্টা করুন অথবা নিচের বিকল্প বাটনটি চাপুন।';
    case 'auth/popup-blocked':
      return 'ব্রাউজার পপ-আপ ব্লক করেছে। নিচের বিকল্প বাটন দিয়ে সাইন ইন করুন।';
    case 'auth/cancelled-popup-request':
      return 'আগের লগইন চেষ্টা বাতিল হয়েছে। আবার চেষ্টা করুন।';
    case 'auth/network-request-failed':
      return 'ইন্টারনেট সংযোগ পাওয়া যায়নি। নেট চালু করে আবার চেষ্টা করুন।';
    case 'auth/unauthorized-domain':
      return `এই ঠিকানা (${window.location.hostname}) Firebase Authorized Domains-এ নেই।`;
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'Firebase Console-এ Anonymous Login চালু করা নেই। Authentication → Sign-in method → Anonymous চালু (Enable) করে Save করুন, তারপর আবার চেষ্টা করুন।';
    case 'auth/web-storage-unsupported':
      return 'এই ফোনের ব্রাউজার/অ্যাপে স্টোরেজ বা কুকি বন্ধ আছে। কুকি চালু করে আবার চেষ্টা করুন।';
    case 'auth/internal-error':
      return 'Google লগইন পেজ লোড হতে সমস্যা হয়েছে। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।';
    case 'auth/invalid-credential':
      return 'Google অ্যাকাউন্ট যাচাই করা যায়নি। আবার চেষ্টা করুন।';
    default:
      return code
        ? `Google দিয়ে সাইন ইন করা যায়নি (${code})। নিচের বিকল্প বাটন চেষ্টা করুন।`
        : 'Google দিয়ে সাইন ইন করা যায়নি। আবার চেষ্টা করুন।';
  }
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const networkOnline = useOnlineStatus();

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoaded, setMessagesLoaded] = useState(false);

  const [showMobileMembers, setShowMobileMembers] = useState(false);
  const [showDesktopSidebar, setShowDesktopSidebar] = useState(true);
  const [selectedProfile, setSelectedProfile] = useState<MemberProfile | null>(null);
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [clockTick, setClockTick] = useState(() => Date.now());
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [latestRelease, setLatestRelease] = useState<AppRelease | null>(null);
  const [dismissedVersionCode, setDismissedVersionCode] = useState<number | null>(null);
  const [showUpdateManager, setShowUpdateManager] = useState(false);

  const feedRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const audioUrlCacheRef = useRef<Map<string, string>>(new Map());
  const mediaUrlCacheRef = useRef<Map<string, string>>(new Map());
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Test Firestore connectivity once on boot
  useEffect(() => {
    void testConnection();
    return () => {
      audioUrlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      audioUrlCacheRef.current.clear();
      mediaUrlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      mediaUrlCacheRef.current.clear();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Auth listener + catch Google redirect sign-in result cleanly on mobile/APK
  useEffect(() => {
    let active = true;
    let authStateSeen = false;
    let redirectDone = false;

    const markReadyIfSettled = () => {
      if (active && authStateSeen && redirectDone) {
        setAuthReady(true);
      }
    };

    void getRedirectResult(auth)
      .then((result) => {
        if (!active) return;
        if (result?.user) {
          setUser(result.user);
          setAuthError(null);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        const code = (error as { code?: string })?.code || '';
        if (code && code !== 'auth/no-auth-event') {
          setAuthError(formatAuthError(code));
        }
      })
      .finally(() => {
        redirectDone = true;
        if (active) {
          setAuthLoading(false);
        }
        markReadyIfSettled();
      });

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      authStateSeen = true;
      if (nextUser) {
        setAuthError(null);
        setAuthReady(true);
      } else {
        setMembers([]);
        setMessages([]);
        setMessagesLoaded(false);
        setSelectedProfile(null);
        setReplyTo(null);
        markReadyIfSettled();
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Lightweight local clock tick to expire stale online indicators without extra DB reads
  useEffect(() => {
    const id = window.setInterval(() => setClockTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);
  const canChat = Boolean(user && (user.emailVerified || user.isAnonymous));
  const isAdmin = isAdminEmail(user?.email, user?.emailVerified);

  const markPresence = useCallback(
    async (online: boolean) => {
      if (!uid || !canChat) return;
      const memberRef = doc(db, 'members', uid);
      try {
        await updateDoc(memberRef, {
          isOnline: online,
          lastSeen: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if doc hasn't been created yet or user just signed out
      }
    },
    [uid, canChat],
  );

  // Ensure member profile exists + manage live online presence heartbeat
  useEffect(() => {
    if (!authReady || !user || !uid || !canChat) return;
    let cancelled = false;

    const initMember = async () => {
      const memberRef = doc(db, 'members', uid);
      try {
        const snap = await getDoc(memberRef);
        if (cancelled) return;

        let savedGuestName = '';
        try {
          savedGuestName = window.localStorage.getItem(GUEST_NAME_STORAGE_KEY)?.trim() || '';
        } catch {
          // Ignore restricted storage
        }

        if (!snap.exists()) {
          const fallbackName =
            user.displayName?.trim() ||
            savedGuestName ||
            user.email?.split('@')[0]?.trim() ||
            'নতুন বন্ধু';
          const safePhotoUrl =
            user.photoURL && user.photoURL.startsWith('https://')
              ? user.photoURL.slice(0, VALIDATION.AVATAR_URL_MAX)
              : '';
          const batch = writeBatch(db);
          batch.set(memberRef, {
            uid,
            displayName: fallbackName.slice(0, VALIDATION.DISPLAY_NAME_MAX),
            avatarUrl: safePhotoUrl,
            avatarData: '',
            avatarColor: pickAvatarColor(uid),
            bio: '',
            statusText: 'আড্ডায় যোগ দিয়েছি',
            isPublic: true,
            isOnline: true,
            lastSeen: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          // Store email PII strictly for verified accounts (never anonymous guests)
          if (user.emailVerified && user.email) {
            batch.set(doc(db, 'members', uid, 'private', 'info'), {
              uid,
              email: user.email.slice(0, 200),
              createdAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } else {
          await updateDoc(memberRef, {
            isOnline: true,
            lastSeen: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        console.error('Member init failed:', error);
        showToast('প্রোফাইল তৈরি করতে সমস্যা হয়েছে—ইন্টারনেট দেখে আবার চেষ্টা করুন।');
      }
    };

    void initMember();

    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void markPresence(true);
      }
    }, PRESENCE_HEARTBEAT_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void markPresence(true);
      } else {
        void markPresence(false);
      }
    };

    const handlePageHide = () => {
      void markPresence(false);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      cancelled = true;
      window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [authReady, user, uid, canChat, markPresence, showToast]);

  // Live members subscription (strictly matches security rule resource.data.isPublic == true)
  useEffect(() => {
    if (!authReady || !uid || !canChat) return;
    const path = 'members';
    const q = query(collection(db, path), where('isPublic', '==', true), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as MemberProfile);
        setMembers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsubscribe;
  }, [authReady, uid, canChat]);

  // Live messages subscription (no composite index needed; client sorts chronologically)
  useEffect(() => {
    if (!authReady || !uid || !canChat) return;
    const path = 'messages';
    const q = query(
      collection(db, path),
      where('roomId', '==', ROOM_ID),
      limit(250),
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => d.data() as ChatMessage)
          .sort((a, b) => {
            const ta = a.createdAt ? a.createdAt.toMillis() : Number.MAX_SAFE_INTEGER;
            const tb = b.createdAt ? b.createdAt.toMillis() : Number.MAX_SAFE_INTEGER;
            return ta - tb;
          });
        setMessages(list);
        setMessagesLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsubscribe;
  }, [authReady, uid, canChat]);

  // Live owner-published app update notice (triggers automatically on app open)
  useEffect(() => {
    if (!authReady || !uid || !canChat) return;
    const unsubscribe = onSnapshot(
      doc(db, 'appConfig', 'release'),
      (snap) => {
        if (snap.exists()) {
          setLatestRelease(snap.data() as AppRelease);
        } else {
          setLatestRelease(null);
        }
      },
      () => {
        // Non-blocking if release config hasn't been created yet
      },
    );
    return unsubscribe;
  }, [authReady, uid, canChat]);

  // Classify members into online vs offline
  const isMemberOnline = useCallback(
    (member: MemberProfile): boolean => {
      if (member.uid === uid) return networkOnline;
      if (!member.isOnline) return false;
      const lastSeenMs = member.lastSeen ? member.lastSeen.toMillis() : 0;
      if (!lastSeenMs) return false;
      return clockTick - lastSeenMs <= PRESENCE_ACTIVE_WINDOW_MS;
    },
    [uid, networkOnline, clockTick],
  );

  const { onlineMembers, offlineMembers, membersById, currentProfile } = useMemo(() => {
    const map = new Map<string, MemberProfile>();
    const online: MemberProfile[] = [];
    const offline: MemberProfile[] = [];

    for (const m of members) {
      map.set(m.uid, m);
      if (isMemberOnline(m)) {
        online.push(m);
      } else {
        offline.push(m);
      }
    }

    online.sort((a, b) => {
      if (a.uid === uid) return -1;
      if (b.uid === uid) return 1;
      return a.displayName.localeCompare(b.displayName, 'bn');
    });
    offline.sort((a, b) => {
      const ta = a.lastSeen ? a.lastSeen.toMillis() : 0;
      const tb = b.lastSeen ? b.lastSeen.toMillis() : 0;
      return tb - ta;
    });

    return {
      onlineMembers: online,
      offlineMembers: offline,
      membersById: map,
      currentProfile: uid ? map.get(uid) ?? null : null,
    };
  }, [members, isMemberOnline, uid]);

  // Auto scroll when new messages arrive if near bottom
  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setShowScrollBottom(false);
    stickToBottomRef.current = true;
  }, []);

  useEffect(() => {
    if (!messagesLoaded) return;
    if (stickToBottomRef.current) {
      const timer = window.setTimeout(() => scrollToBottom('auto'), 40);
      return () => window.clearTimeout(timer);
    }
  }, [messages.length, messagesLoaded, scrollToBottom]);

  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    stickToBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom && messages.length > 0);
  };

  // Passwordless name-only sign-in (Anonymous Auth — zero password, instant chat access)
  const handleGuestSignIn = async (displayName: string) => {
    setAuthLoading(true);
    setAuthError(null);
    const cleanName = displayName.trim().slice(0, VALIDATION.DISPLAY_NAME_MAX);
    try {
      window.localStorage.setItem(GUEST_NAME_STORAGE_KEY, cleanName);
    } catch {
      // Ignore if storage is restricted
    }
    try {
      await signInAnonymously(auth);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      setAuthError(formatAuthError(code));
    } finally {
      setAuthLoading(false);
    }
  };

  // Sign in handler:
  // - Inside the Android APK (same-origin authorized Firebase domain): use redirect directly so there are zero popup race issues
  // - On web browsers: use popup first (with auto-fallback to redirect if blocked)
  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    if (IS_NATIVE_APK) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return;
      } catch (redirectErr) {
        const rCode = (redirectErr as { code?: string })?.code || '';
        setAuthError(formatAuthError(rCode));
        setAuthLoading(false);
        return;
      }
    }
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const rCode = (redirectErr as { code?: string })?.code || '';
          setAuthError(formatAuthError(rCode));
        }
      } else {
        setAuthError(formatAuthError(code));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  // Dedicated alternate sign-in button (popup inside APK, redirect on web)
  const handleSignInAlternate = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      if (IS_NATIVE_APK) {
        await signInWithPopup(auth, googleProvider);
        setAuthLoading(false);
      } else {
        await signInWithRedirect(auth, googleProvider);
      }
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      setAuthError(formatAuthError(code));
      setAuthLoading(false);
    }
  };

  // Sign out handler
  const handleSignOut = async () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
    }
    await markPresence(false);
    setSelectedProfile(null);
    await signOut(auth);
  };

  // Send text message
  const handleSendText = async (text: string, replyTarget: ReplyTarget | null) => {
    if (!user || !uid || !currentProfile) return;
    const messageId = generateDocId('msg');
    const path = `messages/${messageId}`;
    const mentionedUids = extractMentionedUids(text, members);
    stickToBottomRef.current = true;
    try {
      await setDoc(doc(db, 'messages', messageId), {
        id: messageId,
        roomId: ROOM_ID,
        senderId: uid,
        senderName: currentProfile.displayName.slice(0, VALIDATION.DISPLAY_NAME_MAX),
        senderAvatarColor: currentProfile.avatarColor,
        type: 'text',
        text: text.slice(0, VALIDATION.MESSAGE_TEXT_MAX),
        voiceDurationSec: 0,
        voiceMimeType: '',
        mediaMimeType: '',
        mediaChunkCount: 0,
        mediaFileName: '',
        mentionedUids,
        replyToId: replyTarget ? replyTarget.id.slice(0, VALIDATION.ID_MAX) : '',
        replyToName: replyTarget ? replyTarget.senderName.slice(0, VALIDATION.DISPLAY_NAME_MAX) : '',
        replyToPreview: replyTarget ? replyTarget.preview.slice(0, VALIDATION.REPLY_PREVIEW_MAX) : '',
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  // Send voice message atomically paired with /voiceClips/{messageId}
  const handleSendVoice = async (
    audioBase64: string,
    mimeType: string,
    durationSec: number,
    replyTarget: ReplyTarget | null,
  ) => {
    if (!user || !uid || !currentProfile) return;
    const messageId = generateDocId('vc');
    const path = `messages/${messageId}`;
    stickToBottomRef.current = true;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'messages', messageId), {
        id: messageId,
        roomId: ROOM_ID,
        senderId: uid,
        senderName: currentProfile.displayName.slice(0, VALIDATION.DISPLAY_NAME_MAX),
        senderAvatarColor: currentProfile.avatarColor,
        type: 'voice',
        text: '',
        voiceDurationSec: durationSec,
        voiceMimeType: mimeType.slice(0, VALIDATION.VOICE_MIME_MAX),
        mediaMimeType: '',
        mediaChunkCount: 0,
        mediaFileName: '',
        mentionedUids: [],
        replyToId: replyTarget ? replyTarget.id.slice(0, VALIDATION.ID_MAX) : '',
        replyToName: replyTarget ? replyTarget.senderName.slice(0, VALIDATION.DISPLAY_NAME_MAX) : '',
        replyToPreview: replyTarget ? replyTarget.preview.slice(0, VALIDATION.REPLY_PREVIEW_MAX) : '',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'voiceClips', messageId), {
        id: messageId,
        roomId: ROOM_ID,
        senderId: uid,
        mimeType: mimeType.slice(0, VALIDATION.VOICE_MIME_MAX),
        durationSec,
        audioBase64,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('ভয়েস মেসেজ পাঠানো হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  // Send photo or video message atomically with chunked /mediaClips/{messageId}
  const handleSendMedia = async (
    media: PreparedMedia,
    caption: string,
    replyTarget: ReplyTarget | null,
  ) => {
    if (!user || !uid || !currentProfile) return;
    const messageId = generateDocId(media.mediaType === 'video' ? 'vid' : 'img');
    const path = `messages/${messageId}`;
    const mentionedUids = extractMentionedUids(caption, members);
    stickToBottomRef.current = true;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'messages', messageId), {
        id: messageId,
        roomId: ROOM_ID,
        senderId: uid,
        senderName: currentProfile.displayName.slice(0, VALIDATION.DISPLAY_NAME_MAX),
        senderAvatarColor: currentProfile.avatarColor,
        type: media.mediaType,
        text: caption.slice(0, VALIDATION.MESSAGE_TEXT_MAX),
        voiceDurationSec: 0,
        voiceMimeType: '',
        mediaMimeType: media.mimeType.slice(0, VALIDATION.MEDIA_MIME_MAX),
        mediaChunkCount: media.chunks.length,
        mediaFileName: media.fileName.slice(0, VALIDATION.MEDIA_FILE_NAME_MAX),
        mentionedUids,
        replyToId: replyTarget ? replyTarget.id.slice(0, VALIDATION.ID_MAX) : '',
        replyToName: replyTarget ? replyTarget.senderName.slice(0, VALIDATION.DISPLAY_NAME_MAX) : '',
        replyToPreview: replyTarget ? replyTarget.preview.slice(0, VALIDATION.REPLY_PREVIEW_MAX) : '',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'mediaClips', messageId), {
        id: messageId,
        roomId: ROOM_ID,
        senderId: uid,
        mediaType: media.mediaType,
        mimeType: media.mimeType.slice(0, VALIDATION.MEDIA_MIME_MAX),
        fileName: media.fileName.slice(0, VALIDATION.MEDIA_FILE_NAME_MAX),
        chunkCount: media.chunks.length,
        sizeBytes: media.sizeBytes,
        createdAt: serverTimestamp(),
      });
      media.chunks.forEach((chunkData, index) => {
        batch.set(doc(db, 'mediaClips', messageId, 'chunks', `chunk_${index}`), {
          index,
          senderId: uid,
          data: chunkData,
          createdAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(media.mediaType === 'video' ? 'ভিডিও পাঠানো হয়েছে।' : 'ছবি পাঠানো হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  // Admin-only delete message (and voice/media clip + chunks if present)
  const handleDeleteMessage = async (message: ChatMessage) => {
    if (!isAdmin) return;
    const path = `messages/${message.id}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'messages', message.id));
      if (message.type === 'voice') {
        batch.delete(doc(db, 'voiceClips', message.id));
      } else if (message.type === 'image' || message.type === 'video') {
        const chunkCount = Math.max(1, Math.min(VALIDATION.MEDIA_MAX_CHUNKS, message.mediaChunkCount || 1));
        for (let i = 0; i < chunkCount; i++) {
          batch.delete(doc(db, 'mediaClips', message.id, 'chunks', `chunk_${i}`));
        }
        batch.delete(doc(db, 'mediaClips', message.id));
      }
      await batch.commit();
      const cachedAudio = audioUrlCacheRef.current.get(message.id);
      if (cachedAudio) {
        URL.revokeObjectURL(cachedAudio);
        audioUrlCacheRef.current.delete(message.id);
      }
      const cachedMedia = mediaUrlCacheRef.current.get(message.id);
      if (cachedMedia) {
        URL.revokeObjectURL(cachedMedia);
        mediaUrlCacheRef.current.delete(message.id);
      }
      showToast('মেসেজটি মুছে ফেলা হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  // Save my profile
  const handleSaveProfile = async (updates: {
    displayName: string;
    bio: string;
    statusText: string;
    avatarColor: string;
    avatarData: string;
    avatarUrl: string;
  }) => {
    if (!uid) return;
    const path = `members/${uid}`;
    try {
      await updateDoc(doc(db, 'members', uid), {
        displayName: updates.displayName,
        bio: updates.bio,
        statusText: updates.statusText,
        avatarColor: updates.avatarColor,
        avatarData: updates.avatarData,
        avatarUrl: updates.avatarUrl,
        updatedAt: serverTimestamp(),
      });
      showToast('প্রোফাইল আপডেট হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  // Admin-only publish app update notice to all users' phones
  const handlePublishUpdate = async (payload: {
    latestVersionCode: number;
    latestVersionName: string;
    downloadUrl: string;
    releaseNotes: string;
    forceUpdate: boolean;
  }) => {
    if (!uid || !isAdmin) return;
    const path = 'appConfig/release';
    try {
      await setDoc(doc(db, 'appConfig', 'release'), {
        id: 'release',
        latestVersionCode: payload.latestVersionCode,
        latestVersionName: payload.latestVersionName,
        downloadUrl: payload.downloadUrl,
        releaseNotes: payload.releaseNotes,
        forceUpdate: payload.forceUpdate,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      showToast('নতুন আপডেট নোটিশ সবার ফোনে পাঠানো হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  // Group messages with Bengali date headers
  const messageItems = useMemo(() => {
    const items: Array<
      | { kind: 'date'; key: string; label: string }
      | { kind: 'message'; key: string; message: ChatMessage }
    > = [];
    let lastDateKey = '';
    for (const msg of messages) {
      const dt = msg.createdAt ? msg.createdAt.toDate() : new Date();
      const dateKey = `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`;
      if (dateKey !== lastDateKey) {
        lastDateKey = dateKey;
        items.push({ kind: 'date', key: `date-${dateKey}`, label: formatDayLabel(dt) });
      }
      items.push({ kind: 'message', key: msg.id, message: msg });
    }
    return items;
  }, [messages]);

  // Loading auth state
  if (!authReady) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#F6F7F5] text-[#0F766E] dark:bg-[#0E1413] dark:text-teal-300">
        <img
          src="/src/assets/images/adda_app_icon_1798395341624.jpg"
          alt="আড্ডা"
          className="h-14 w-14 rounded-2xl object-cover shadow-sm"
        />
        <span className="text-2xl font-bold tracking-tight">আড্ডা</span>
        <Loader2 className="h-5 w-5 animate-spin opacity-70" />
      </div>
    );
  }

  // Signed out -> welcome / sign-in gate
  if (!user) {
    return (
      <AuthGate
        onGuestSignIn={handleGuestSignIn}
        onSignIn={handleSignIn}
        onSignInRedirect={handleSignInAlternate}
        loading={authLoading}
        error={authError}
      />
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F6F7F5] text-[#141C1A] supports-[height:100dvh]:h-[100dvh] dark:bg-[#0E1413] dark:text-[#EDF2F0]">
      {/* Desktop Active Users Sidebar */}
      {showDesktopSidebar && (
        <aside className="hidden h-full w-[308px] shrink-0 border-r border-[#E5E8E4] lg:block dark:border-white/10">
          <MembersPanel
            onlineMembers={onlineMembers}
            offlineMembers={offlineMembers}
            currentUserId={user.uid}
            currentProfile={currentProfile}
            onSelectMember={(m) => setSelectedProfile(m)}
            onOpenMyProfile={() => {
              if (currentProfile) setSelectedProfile(currentProfile);
            }}
            isAdmin={isAdmin}
            onOpenUpdateManager={isAdmin ? () => setShowUpdateManager(true) : undefined}
          />
        </aside>
      )}

      {/* Main Chat Column */}
      <main className="relative flex min-w-0 flex-1 flex-col">
        {/* Top Bar (compact, single-row) */}
        <header className="pt-safe flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E5E8E4] bg-white/95 px-3 backdrop-blur-sm sm:px-5 dark:border-white/10 dark:bg-[#131B19]/95">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowDesktopSidebar((prev) => !prev)}
              aria-label={showDesktopSidebar ? 'সদস্য তালিকা লুকান' : 'সদস্য তালিকা দেখুন'}
              title={showDesktopSidebar ? 'সদস্য তালিকা লুকান' : 'সদস্য তালিকা দেখুন'}
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5C6B66] transition hover:bg-[#F1F4F2] lg:inline-flex dark:text-slate-300 dark:hover:bg-white/10"
            >
              {showDesktopSidebar ? (
                <PanelLeftClose className="h-5 w-5" />
              ) : (
                <PanelLeftOpen className="h-5 w-5" />
              )}
            </button>

            <img
              src="/src/assets/images/adda_app_icon_1798395341624.jpg"
              alt="আড্ডা লোগো"
              className="h-9 w-9 shrink-0 rounded-xl object-cover"
            />

            <div className="min-w-0">
              <h1 className="truncate text-lg leading-tight font-bold tracking-tight text-[#141C1A] dark:text-[#EDF2F0]">
                আড্ডা
              </h1>
              <button
                type="button"
                onClick={() => setShowMobileMembers(true)}
                className="flex items-center gap-1.5 text-left text-xs text-[#15803D] transition hover:underline lg:pointer-events-none dark:text-emerald-400"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#16A34A]" aria-hidden="true" />
                <span className="truncate font-medium tabular-nums">
                  {toBengaliNumber(onlineMembers.length)} জন অনলাইনে আছেন
                </span>
              </button>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'লাইট মোড' : 'ডার্ক মোড'}
              title={theme === 'dark' ? 'লাইট মোড' : 'ডার্ক মোড'}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#5C6B66] transition hover:bg-[#F1F4F2] dark:text-slate-300 dark:hover:bg-white/10"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {currentProfile && (
              <button
                type="button"
                onClick={() => setSelectedProfile(currentProfile)}
                aria-label="আমার প্রোফাইল"
                title="আমার প্রোফাইল"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                <Avatar
                  name={currentProfile.displayName}
                  avatarData={currentProfile.avatarData}
                  avatarUrl={currentProfile.avatarUrl}
                  color={currentProfile.avatarColor}
                  size="sm"
                  showOnlineStatus
                  isOnline
                />
              </button>
            )}
          </div>
        </header>

        {/* Active users slim strip on desktop when sidebar is collapsed */}
        {!showDesktopSidebar && onlineMembers.length > 0 && (
          <div className="hidden items-center gap-3 border-b border-[#E5E8E4] bg-white px-5 py-2 lg:flex dark:border-white/10 dark:bg-[#131B19]">
            <span className="shrink-0 text-xs font-semibold text-[#15803D] tabular-nums dark:text-emerald-400">
              সক্রিয় ({toBengaliNumber(onlineMembers.length)}):
            </span>
            <div className="flex items-center gap-2 overflow-x-auto">
              {onlineMembers.map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  onClick={() => setSelectedProfile(m)}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-xs font-medium text-[#2E3A36] transition hover:bg-[#F1F4F2] dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <Avatar
                    name={m.displayName}
                    avatarData={m.avatarData}
                    avatarUrl={m.avatarUrl}
                    color={m.avatarColor}
                    size="xs"
                    showOnlineStatus
                    isOnline
                  />
                  <span className="max-w-[110px] truncate">{m.displayName}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Offline Connectivity Notice */}
        {!networkOnline && (
          <div className="flex shrink-0 items-center justify-center gap-2 bg-amber-600 px-4 py-1.5 text-xs font-medium text-white">
            <WifiOff className="h-3.5 w-3.5" />
            <span>ইন্টারনেট সংযোগ নেই — অফলাইন মোড চলছে।</span>
          </div>
        )}

        {/* Unverified Non-Anonymous Email Notice (safety guard) */}
        {!canChat && (
          <div className="flex shrink-0 items-center justify-center gap-2 bg-amber-600 px-4 py-1.5 text-xs font-medium text-white">
            <span>চ্যাট শুরু করতে নাম দিয়ে অথবা যাচাইকৃত Google অ্যাকাউন্ট দিয়ে প্রবেশ করুন।</span>
          </div>
        )}

        {/* Brief profile initialization notice right after first sign-up */}
        {canChat && !currentProfile && networkOnline && (
          <div className="flex shrink-0 items-center justify-center gap-2 bg-[#0F766E]/10 px-4 py-1.5 text-xs font-medium text-[#0F766E] dark:bg-teal-400/15 dark:text-teal-200">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>আপনার প্রোফাইল তৈরি হচ্ছে — এক মুহূর্ত অপেক্ষা করুন...</span>
          </div>
        )}

        {/* Scrollable Message Feed */}
        <div
          ref={feedRef}
          onScroll={handleFeedScroll}
          className="adda-chat-bg adda-scroll relative flex-1 overflow-y-auto py-4"
        >
          {!messagesLoaded ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-[#5C6B66] dark:text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin text-[#0F766E] dark:text-teal-300" />
              <span>মেসেজ লোড হচ্ছে...</span>
            </div>
          ) : messageItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <img
                src="/src/assets/images/adda_app_icon_1798395341624.jpg"
                alt="আড্ডা"
                className="h-14 w-14 rounded-2xl object-cover opacity-90"
              />
              <h2 className="mt-4 text-lg font-bold text-[#141C1A] dark:text-[#EDF2F0]">
                আড্ডা শুরু করুন!
              </h2>
              <p className="mt-1 max-w-xs text-sm text-[#5C6B66] dark:text-slate-400">
                নিচে একটি টেক্সট বা ভয়েস মেসেজ পাঠিয়ে বন্ধুদের সাথে প্রথম কথা বলুন।
              </p>
            </div>
          ) : (
            <div className="mx-auto flex max-w-4xl flex-col gap-3.5">
              {messageItems.map((item) => {
                if (item.kind === 'date') {
                  return (
                    <div key={item.key} className="my-1 flex items-center justify-center">
                      <span className="text-xs font-medium text-[#5C6B66] dark:text-slate-400">
                        {item.label}
                      </span>
                    </div>
                  );
                }
                const msg = item.message;
                const senderProfile = membersById.get(msg.senderId);
                const isMentioningMe = Boolean(
                  uid &&
                    msg.senderId !== uid &&
                    ((Array.isArray(msg.mentionedUids) && msg.mentionedUids.includes(uid)) ||
                      (currentProfile &&
                        msg.text.toLowerCase().includes(`@${currentProfile.displayName.trim().toLowerCase()}`))),
                );
                return (
                  <MessageBubble
                    key={item.key}
                    message={msg}
                    isOwn={msg.senderId === user.uid}
                    isAdmin={isAdmin}
                    isMentioningMe={isMentioningMe}
                    members={members}
                    senderProfile={senderProfile}
                    senderIsOnline={senderProfile ? isMemberOnline(senderProfile) : false}
                    onReply={(target) => setReplyTo(target)}
                    onDelete={handleDeleteMessage}
                    onOpenProfile={(m) => setSelectedProfile(m)}
                    audioUrlCache={audioUrlCacheRef}
                    mediaUrlCache={mediaUrlCacheRef}
                    activeAudioRef={activeAudioRef}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Scroll-to-bottom button */}
        {showScrollBottom && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            aria-label="সর্বশেষ মেসেজে যান"
            className="absolute right-4 bottom-24 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E8E4] bg-white text-[#0F766E] shadow-md transition hover:bg-[#F1F4F2] sm:right-6 dark:border-white/15 dark:bg-[#192320] dark:text-teal-300"
          >
            <ArrowDown className="h-5 w-5" />
          </button>
        )}

        {/* Transient Toast */}
        {toast && (
          <div
            role="status"
            className="pointer-events-none fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#141C1A] px-4 py-2 text-xs font-medium text-white shadow-lg dark:bg-[#EDF2F0] dark:text-[#141C1A]"
          >
            {toast}
          </div>
        )}

        {/* Bottom Composer */}
        <Composer
          members={members}
          currentUserId={user.uid}
          isMemberOnline={isMemberOnline}
          onSendText={handleSendText}
          onSendVoice={handleSendVoice}
          onSendMedia={handleSendMedia}
          replyTo={replyTo}
          onClearReply={() => setReplyTo(null)}
          disabled={!currentProfile || !networkOnline}
        />
      </main>

      {/* Mobile Active Users Slide-Over Drawer */}
      {showMobileMembers && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setShowMobileMembers(false)}
          role="dialog"
          aria-modal="true"
          aria-label="অনলাইন সদস্যদের তালিকা"
        >
          <div
            className="h-full w-[86%] max-w-[340px] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <MembersPanel
              onlineMembers={onlineMembers}
              offlineMembers={offlineMembers}
              currentUserId={user.uid}
              currentProfile={currentProfile}
              onSelectMember={(m) => setSelectedProfile(m)}
              onOpenMyProfile={() => {
                if (currentProfile) setSelectedProfile(currentProfile);
              }}
              isDrawer
              onClose={() => setShowMobileMembers(false)}
              isAdmin={isAdmin}
              onOpenUpdateManager={isAdmin ? () => setShowUpdateManager(true) : undefined}
            />
          </div>
        </div>
      )}

      {/* Profile Modal (Self Edit or Friend View) */}
      {selectedProfile && (
        <ProfileModal
          member={selectedProfile}
          isSelf={selectedProfile.uid === user.uid}
          isOnline={isMemberOnline(selectedProfile)}
          isAdminViewer={isAdmin}
          memberIsAdmin={selectedProfile.uid === user.uid ? isAdmin : false}
          userEmail={selectedProfile.uid === user.uid ? user.email : null}
          googlePhotoUrl={
            selectedProfile.uid === user.uid && user.photoURL?.startsWith('https://')
              ? user.photoURL
              : null
          }
          onClose={() => setSelectedProfile(null)}
          onSave={selectedProfile.uid === user.uid ? handleSaveProfile : undefined}
          onSignOut={selectedProfile.uid === user.uid ? handleSignOut : undefined}
        />
      )}

      {/* Owner-only App Update Publisher */}
      {isAdmin && showUpdateManager && (
        <UpdateManagerModal
          currentRelease={latestRelease}
          onClose={() => setShowUpdateManager(false)}
          onPublish={handlePublishUpdate}
        />
      )}

      {/* Automatic App Update Prompt for older installed versions */}
      {latestRelease &&
        latestRelease.latestVersionCode > APP_VERSION_CODE &&
        dismissedVersionCode !== latestRelease.latestVersionCode && (
          <UpdatePromptModal
            release={latestRelease}
            isAdmin={isAdmin}
            onDismiss={() => setDismissedVersionCode(latestRelease.latestVersionCode)}
          />
        )}
    </div>
  );
}
