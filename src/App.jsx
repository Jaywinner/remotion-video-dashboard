import React, { useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'remotion_studio_gemini_key';
const RESUME_JOB_STORAGE_KEY = 'remotion_studio_story_resume_job';
const ACTIVE_JOB_STORAGE_KEY = 'remotion_studio_active_job';
const IMAGE_PROVIDER_STORAGE_KEY = 'remotion_studio_image_provider';
const VOICEOVER_PROVIDER_STORAGE_KEY = 'remotion_studio_voiceover_provider';
const CLOUDFLARE_ACCOUNT_STORAGE_KEY = 'remotion_studio_cloudflare_account';
const CLOUDFLARE_TOKEN_STORAGE_KEY = 'remotion_studio_cloudflare_token';

function nowTime() {
  return new Date().toLocaleTimeString([], { hour12: false });
}

const VOICES = [
  { id: 'Charon', label: 'Charon', desc: 'Deep, authoritative male (documentary / narration)' },
  { id: 'Puck', label: 'Puck', desc: 'Youthful, energetic male' },
  { id: 'Kore', label: 'Kore', desc: 'Warm, friendly female' },
  { id: 'Fenrir', label: 'Fenrir', desc: 'Bold, dramatic male' },
  { id: 'Aoede', label: 'Aoede', desc: 'Smooth, elegant female' },
  { id: 'Leda', label: 'Leda', desc: 'Calm, soothing female' },
  { id: 'Orus', label: 'Orus', desc: 'Confident, clear male' },
  { id: 'Zephyr', label: 'Zephyr', desc: 'Bright, cheerful neutral' },
];

const VOICE_STYLES = [
  { id: 'storytelling and narrative', label: 'Storytelling & Narrative (Documentary)' },
  { id: 'dramatic and intense', label: 'Dramatic & Intense' },
  { id: 'energetic and excited', label: 'Energetic & Excited (Hype / Rap / Sports)' },
  { id: 'warm and conversational', label: 'Warm & Conversational (Podcast)' },
  { id: 'cheerful and friendly', label: 'Cheerful & Friendly' },
  { id: 'calm and relaxed', label: 'Calm & Relaxed (Lofi / Chill)' },
  { id: 'serious and professional', label: 'Serious & Professional' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('generator'); // 'generator' | 'editor'

  const [serverOnline, setServerOnline] = useState(null);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(STORAGE_KEY) || '');
  const [showKey, setShowKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState({ state: 'idle', message: '' });
  const [imageProvider, setImageProvider] = useState(
    () => sessionStorage.getItem(IMAGE_PROVIDER_STORAGE_KEY) || 'hybrid'
  );
  const [voiceoverProvider, setVoiceoverProvider] = useState(
    () => sessionStorage.getItem(VOICEOVER_PROVIDER_STORAGE_KEY) || 'hybrid'
  );
  const [hybridGeminiImageCount, setHybridGeminiImageCount] = useState(2);
  const [cloudflareAccountId, setCloudflareAccountId] = useState(
    () => sessionStorage.getItem(CLOUDFLARE_ACCOUNT_STORAGE_KEY) || ''
  );
  const [cloudflareApiToken, setCloudflareApiToken] = useState(
    () => sessionStorage.getItem(CLOUDFLARE_TOKEN_STORAGE_KEY) || ''
  );
  const [showCloudflareToken, setShowCloudflareToken] = useState(false);
  const [cloudflareStatus, setCloudflareStatus] = useState({ state: 'idle', message: '' });

  // Creative Prompt State
  const [prompt, setPrompt] = useState(
    'Living in Paris: Romanticizing the small everyday moments, from the morning walk along the Seine to the aroma of espresso in a quiet corner bistro.'
  );

  // Video Settings
  const [selectedVoice, setSelectedVoice] = useState('Charon');
  const [voiceStyle, setVoiceStyle] = useState('storytelling and narrative');
  const [durationMode, setDurationMode] = useState('short'); // 'short' | 'long'
  const [durationSeconds, setDurationSeconds] = useState(15);
  const [targetDurationMinutes, setTargetDurationMinutes] = useState(5);
  const [renderQuality, setRenderQuality] = useState('fast'); // 'fast' | 'high'
  const [templateStyle, setTemplateStyle] = useState('motion-graphics'); // 'motion-graphics' | 'story-mode'
  const [aspectRatio, setAspectRatio] = useState('16:9'); // '16:9' | '9:16'
  const [includeAiVisuals, setIncludeAiVisuals] = useState(true);

  // Reviewed / Extracted Plan State
  const [directorPlan, setDirectorPlan] = useState(null);
  const [analyzedPrompt, setAnalyzedPrompt] = useState('');
  const hasCurrentLocalRemotionPlan =
    directorPlan?.visualEngine === 'remotion-local' && analyzedPrompt === prompt.trim();
  const [isPlanning, setIsPlanning] = useState(false);
  const [editedVoiceoverScript, setEditedVoiceoverScript] = useState('');
  const [remixVideoTitle, setRemixVideoTitle] = useState('');

  // Uploaded Music State
  const [curatedTracks, setCuratedTracks] = useState([]);
  const [selectedTrackId, setSelectedTrackId] = useState('');
  const [uploadedAudio, setUploadedAudio] = useState(null);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [bgMusicVolume, setBgMusicVolume] = useState(0.22);

  // Video Remix / Editor Tab State
  const [uploadedVideoClip, setUploadedVideoClip] = useState(null);
  const [isUploadingVideoClip, setIsUploadingVideoClip] = useState(false);
  const [editVoiceoverText, setEditVoiceoverText] = useState('');
  const [editStartSec, setEditStartSec] = useState(0);
  const [editDurationSec, setEditDurationSec] = useState(15);
  const [isEditingVideo, setIsEditingVideo] = useState(false);

  // Render & Progress State
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [error, setError] = useState('');
  const [resumeJobId, setResumeJobId] = useState(
    () => localStorage.getItem(RESUME_JOB_STORAGE_KEY) || ''
  );
  const [logs, setLogs] = useState([]);
  const [videos, setVideos] = useState([]);
  const [activeVideo, setActiveVideo] = useState(null);

  const eventSourceRef = useRef(null);
  const pollTimerRef = useRef(null);
  const verifyAbortRef = useRef(null);
  const cloudflareVerifyAbortRef = useRef(null);
  const audioInputRef = useRef(null);
  const videoInputRef = useRef(null);

  function addLog(text, type = 'info') {
    setLogs((prev) => [...prev.slice(-40), { time: nowTime(), text, type }]);
  }

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, apiKey);
  }, [apiKey]);

  useEffect(() => {
    sessionStorage.setItem(IMAGE_PROVIDER_STORAGE_KEY, imageProvider);
    sessionStorage.setItem(VOICEOVER_PROVIDER_STORAGE_KEY, voiceoverProvider);
    sessionStorage.setItem(CLOUDFLARE_ACCOUNT_STORAGE_KEY, cloudflareAccountId);
    sessionStorage.setItem(CLOUDFLARE_TOKEN_STORAGE_KEY, cloudflareApiToken);
  }, [imageProvider, voiceoverProvider, cloudflareAccountId, cloudflareApiToken]);

  useEffect(() => {
    localStorage.removeItem('remotion_studio_openai_key');
    localStorage.removeItem('remotion_studio_provider_mode');
    localStorage.removeItem('remotion_studio_story_resume_provider_mode');

    fetch('/api/audio-tracks')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.tracks)) {
          setCuratedTracks(data.tracks);
        }
      })
      .catch(() => {});

    fetch('/api/health', { signal: AbortSignal.timeout(4000) })
      .then((res) => setServerOnline(res.ok))
      .catch(() => setServerOnline(false));

    fetch('/api/videos')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.videos) && data.videos.length > 0) {
          setVideos(data.videos);
          setActiveVideo(data.videos[0]);
        }
      })
      .catch(() => {});

    const checkActiveJob = async (reconnectStream = false) => {
      const savedActiveId = localStorage.getItem(ACTIVE_JOB_STORAGE_KEY);
      if (!savedActiveId) return;
      try {
        const res = await fetch(`/api/jobs/${savedActiveId}`);
        if (res.status === 404) {
          localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
          return;
        }
        if (!res.ok) return;
        const job = await res.json();
        if (job.status === 'done' && job.video) {
          localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
          localStorage.removeItem(RESUME_JOB_STORAGE_KEY);
          setResumeJobId('');
          setIsGenerating(false);
          setProgress(100);
          setProgressMessage(job.message || 'Video ready!');
          setVideos((prev) => [job.video, ...prev.filter((v) => v.id !== job.video.id)]);
          setActiveVideo(job.video);
        } else if (job.status === 'running' || job.status === 'queued') {
          setIsGenerating(true);
          if (typeof job.progress === 'number') setProgress(job.progress);
          if (job.message) setProgressMessage(job.message);
          if (reconnectStream) connectToJob(savedActiveId, Boolean(localStorage.getItem(RESUME_JOB_STORAGE_KEY)));
        } else if (job.status === 'error') {
          localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
          setIsGenerating(false);
          if (job.error) setError(job.error);
        }
      } catch {
        // Ignore transient offline wakeup errors
      }
    };

    checkActiveJob(true);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkActiveJob(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      eventSourceRef.current?.close();
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      verifyAbortRef.current?.abort();
      cloudflareVerifyAbortRef.current?.abort();
    };
  }, []);

  async function verifyApiKey(keyToTest = apiKey) {
    if (!keyToTest || !keyToTest.trim()) {
      const msg = 'Paste your Gemini API key first.';
      setKeyStatus({ state: 'invalid', message: msg });
      addLog(msg, 'err');
      return false;
    }

    verifyAbortRef.current?.abort();
    const controller = new AbortController();
    verifyAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    setKeyStatus({ state: 'checking', message: 'Checking key...' });
    addLog('Verifying Gemini API key...');

    try {
      const res = await fetch('/api/verify-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: keyToTest.trim() }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.valid) {
        const errMsg = data.error || `Verification failed (HTTP ${res.status}).`;
        setKeyStatus({ state: 'invalid', message: errMsg });
        addLog(`Key check failed: ${errMsg}`, 'err');
        return false;
      }

      const okMsg = `Verified (${data.model} ready)`;
      setKeyStatus({ state: 'valid', message: okMsg });
      addLog(`✓ ${okMsg}`, 'ok');
      return true;
    } catch (err) {
      clearTimeout(timeoutId);
      const errMsg =
        err.name === 'AbortError'
          ? 'Timed out — check your internet connection.'
          : err.message;
      setKeyStatus({ state: 'invalid', message: errMsg });
      addLog(`Key check error: ${errMsg}`, 'err');
      return false;
    }
  }

  async function verifyCloudflareConnection() {
    if (!cloudflareAccountId.trim() || !cloudflareApiToken.trim()) {
      const message = 'Enter your Cloudflare Account ID and API token first.';
      setCloudflareStatus({ state: 'invalid', message });
      return false;
    }

    cloudflareVerifyAbortRef.current?.abort();
    const controller = new AbortController();
    cloudflareVerifyAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    setCloudflareStatus({ state: 'checking', message: 'Checking Cloudflare access...' });

    try {
      const res = await fetch('/api/verify-cloudflare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cloudflareAccountId: cloudflareAccountId.trim(),
          cloudflareApiToken: cloudflareApiToken.trim(),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.valid) {
        const message = data.error || `Cloudflare check failed (HTTP ${res.status}).`;
        setCloudflareStatus({ state: 'invalid', message });
        return false;
      }

      setCloudflareStatus({ state: 'valid', message: data.message });
      return true;
    } catch (err) {
      clearTimeout(timeoutId);
      const message = err.name === 'AbortError'
        ? 'Timed out checking Cloudflare. Check your connection and try again.'
        : err.message;
      setCloudflareStatus({ state: 'invalid', message });
      return false;
    }
  }

  // Handle Song / Music Upload
  async function handleAudioUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingAudio(true);
    addLog(`Uploading audio: "${file.name}"...`);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload-audio', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to upload audio file');
      }

      setUploadedAudio(data);
      addLog(`✓ Audio loaded: ${data.originalName} (${data.durationSeconds}s)`, 'ok');
    } catch (err) {
      addLog(`Audio upload error: ${err.message}`, 'err');
      setError(err.message);
    } finally {
      setIsUploadingAudio(false);
    }
  }

  function removeUploadedAudio() {
    setUploadedAudio(null);
    if (audioInputRef.current) audioInputRef.current.value = '';
    addLog('Removed custom audio track.');
  }

  // Handle Video Clip Upload
  async function handleVideoClipUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingVideoClip(true);
    addLog(`Uploading video clip: "${file.name}"...`);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload-video', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to upload video clip');
      }

      setUploadedVideoClip(data);
      setEditDurationSec(data.durationSeconds || 15);
      addLog(`✓ Video loaded: ${data.originalName} (${data.durationSeconds}s, ${data.width}x${data.height})`, 'ok');
    } catch (err) {
      addLog(`Video upload error: ${err.message}`, 'err');
      setError(err.message);
    } finally {
      setIsUploadingVideoClip(false);
    }
  }

  function selectTemplate(nextStyle) {
    setTemplateStyle(nextStyle);
    setAspectRatio(nextStyle === 'story-mode' ? '9:16' : '16:9');
    if (nextStyle === 'story-mode') setIncludeAiVisuals(true);
    if (directorPlan && directorPlan.templateStyle !== nextStyle) {
      setDirectorPlan(null);
      setAnalyzedPrompt('');
    }
    if (nextStyle === 'story-mode' && prompt.startsWith('Living in Paris:')) {
      setPrompt(
        'A quiet heartfelt cinematic 3D animated story about an old clockmaker who stays up every night repairing broken toys for neighborhood kids, until one Christmas Eve the toys quietly repair his shop for him.'
      );
    } else if (nextStyle === 'motion-graphics' && prompt.startsWith('A quiet heartfelt cinematic 3D animated story')) {
      setPrompt(
        'Living in Paris: Romanticizing the small everyday moments, from the morning walk along the Seine to the aroma of espresso in a quiet corner bistro.'
      );
    }
  }

  // AI Director: Parse Prompt, Extract Voiceover Speech, & Analyze Background Audio
  async function handleAnalyzePrompt() {
    if (!prompt.trim()) {
      setError('Please enter your video idea or direction first.');
      return;
    }

    setIsPlanning(true);
    setError('');
    addLog(
      `AI Director: Planning with ${
        imageProvider === 'hybrid'
          ? 'Hybrid (Cloudflare planning + Gemini backup)'
          : imageProvider === 'cloudflare'
            ? 'Cloudflare Workers AI'
            : 'Gemini'
      }...`
    );

    try {
      const res = await fetch('/api/direct-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: apiKey.trim(),
          imageProvider,
          cloudflareAccountId: cloudflareAccountId.trim(),
          cloudflareApiToken: cloudflareApiToken.trim(),
          prompt: prompt.trim(),
          durationSeconds: Number(durationSeconds),
          isLongform: durationMode === 'long',
          targetDurationMinutes: Number(targetDurationMinutes),
          templateStyle,
          aspectRatio,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.plan) {
        throw new Error(data.error || 'Failed to extract video plan');
      }

      setDirectorPlan(data.plan);
      setAnalyzedPrompt(prompt.trim());
      setEditedVoiceoverScript(data.plan.voiceoverScript || '');
      setRemixVideoTitle(data.plan.title || '');
      if (data.plan.suggestedDurationSeconds) {
        setDurationSeconds(Number(data.plan.suggestedDurationSeconds));
      }
      if (data.plan.suggestedVoice) setSelectedVoice(data.plan.suggestedVoice);
      if (data.plan.suggestedTone) setVoiceStyle(data.plan.suggestedTone);
      if (data.plan.soundDesign?.matchedTrack?.id) {
        setSelectedTrackId(data.plan.soundDesign.matchedTrack.id);
      }

      addLog(
        data.plan.visualEngine === 'remotion-local'
          ? '✓ Animated Remotion exploded-view plan ready. Choose a narration provider if you want spoken audio.'
          : templateStyle === 'story-mode'
            ? '✓ Analysis complete: Speech, background audio & visual scenes ready!'
            : '✓ AI plan ready: scene-specific visuals, Remotion motion, narration, and subtitles.',
        'ok'
      );
    } catch (err) {
      setError(err.message);
      addLog(`Director error: ${err.message}`, 'err');
    } finally {
      setIsPlanning(false);
    }
  }

  function cancelGeneration() {
    eventSourceRef.current?.close();
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
    setIsGenerating(false);
    setProgressMessage('Cancelled by user.');
    addLog('Cancelled by user.', 'err');
  }

  function connectToJob(jobId, resumable = false) {
    if (resumable) {
      setResumeJobId(jobId);
      localStorage.setItem(RESUME_JOB_STORAGE_KEY, jobId);
    }
    localStorage.setItem(ACTIVE_JOB_STORAGE_KEY, jobId);

    eventSourceRef.current?.close();
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    let lastStage = '';
    let lastLogAt = 0;

    const handleJobSnapshot = (msg, sourceStream) => {
      if (typeof msg.progress === 'number') {
        setProgress(Math.max(0, Math.min(100, msg.progress)));
      }
      if (msg.message) setProgressMessage(msg.message);

      const now = Date.now();
      if (
        msg.message &&
        (msg.stage !== lastStage || now - lastLogAt > 2000 || msg.status === 'done' || msg.status === 'error')
      ) {
        lastStage = msg.stage || lastStage;
        lastLogAt = now;
        addLog(msg.message, msg.status === 'done' ? 'ok' : msg.status === 'error' ? 'err' : 'info');
      }

      if (msg.status === 'done' && msg.video) {
        setVideos((prev) => [msg.video, ...prev.filter((v) => v.id !== msg.video.id)]);
        setActiveVideo(msg.video);
        setIsGenerating(false);
        setResumeJobId('');
        localStorage.removeItem(RESUME_JOB_STORAGE_KEY);
        localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
        sourceStream?.close();
        if (pollTimerRef.current) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
      } else if (msg.status === 'error') {
        setError(msg.error || 'Video generation failed.');
        setIsGenerating(false);
        localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
        sourceStream?.close();
        if (pollTimerRef.current) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
      }
    };

    const startPollingFallback = () => {
      if (pollTimerRef.current) return;
      let consecutiveFailures = 0;
      setProgressMessage((prev) => prev || 'Connection interrupted (mobile sleep/proxy); syncing progress...');
      pollTimerRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/jobs/${jobId}`);
          if (res.status === 404) {
            throw new Error(
              resumable
                ? 'Render instance restarted. Continue Story Mode to resume from the saved checkpoint.'
                : 'Lost connection to the render job on the server.'
            );
          }
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          consecutiveFailures = 0;
          const snapshot = await res.json();
          handleJobSnapshot(snapshot, null);
        } catch (pollErr) {
          consecutiveFailures++;
          if (consecutiveFailures >= 6) {
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
            localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
            const errMsg = pollErr.message || 'Lost connection to the render stream.';
            setError(errMsg);
            addLog(errMsg, 'err');
            setIsGenerating(false);
          }
        }
      }, 2500);
    };

    const es = new EventSource(`/api/jobs/${jobId}/stream`);
    eventSourceRef.current = es;
    es.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      handleJobSnapshot(msg, es);
    };
    es.onerror = () => {
      es.close();
      startPollingFallback();
    };
  }

  // Submit Video Generation Job
  async function handleSubmit(e) {
    if (e) e.preventDefault();
    setError('');
    setProgress(0);
    setProgressMessage('');

    let planToSend = directorPlan && analyzedPrompt === prompt.trim() ? directorPlan : null;
    const usesLocalRemotion = planToSend?.visualEngine === 'remotion-local';
    const shouldGenerateAiVisuals =
      templateStyle === 'story-mode' || (!usesLocalRemotion && includeAiVisuals);
    const hasGeminiKey = Boolean(apiKey.trim());
    const hasCloudflareCreds = Boolean(cloudflareAccountId.trim() && cloudflareApiToken.trim());
    const needsCloudflare =
      (imageProvider === 'cloudflare' &&
        (!planToSend?.voiceoverScript || (shouldGenerateAiVisuals && !usesLocalRemotion))) ||
      voiceoverProvider === 'cloudflare';

    if (
      imageProvider === 'gemini' &&
      !hasGeminiKey &&
      (!planToSend || shouldGenerateAiVisuals || voiceoverProvider === 'gemini')
    ) {
      setError('Enter a Gemini API key, or switch AI Provider to Hybrid or Cloudflare.');
      return;
    }
    if (imageProvider === 'hybrid' && !hasGeminiKey && !hasCloudflareCreds) {
      setError('Enter your Gemini API key and/or Cloudflare credentials for Hybrid mode.');
      return;
    }
    if (voiceoverProvider === 'gemini' && !hasGeminiKey) {
      setError('Enter a Gemini API key for spoken narration, or choose Hybrid, Cloudflare Aura, or captions only.');
      return;
    }
    if (voiceoverProvider === 'hybrid' && !hasGeminiKey && !hasCloudflareCreds) {
      setError('Enter a Gemini API key or Cloudflare credentials for Hybrid narration.');
      return;
    }
    if (needsCloudflare && !hasCloudflareCreds) {
      setError('Enter your Cloudflare Account ID and API token for Workers AI.');
      return;
    }
    if ((needsCloudflare || (imageProvider === 'hybrid' && hasCloudflareCreds)) && cloudflareStatus.state !== 'valid') {
      setError('Verify your Cloudflare connection before generating visuals.');
      return;
    }
    setIsGenerating(true);
    setProgress(2);
    setProgressMessage('Initializing production pipeline...');
    addLog('Starting video generation...');

    try {
      if (planToSend) {
        planToSend = {
          ...planToSend,
          title: remixVideoTitle || planToSend.title,
          voiceoverScript: editedVoiceoverScript || planToSend.voiceoverScript,
          subtitles: editedVoiceoverScript || planToSend.subtitles,
        };
      }

      const sendCloudflareCreds =
        hasCloudflareCreds &&
        (imageProvider === 'cloudflare' ||
          imageProvider === 'hybrid' ||
          voiceoverProvider === 'cloudflare' ||
          voiceoverProvider === 'hybrid');
      const payload = {
        mode: durationMode === 'long' ? 'longform' : 'prompt',
        templateStyle,
        aspectRatio,
        includeAiVisuals: shouldGenerateAiVisuals,
        imageProvider,
        voiceoverProvider,
        hybridGeminiImageCount: Number(hybridGeminiImageCount) || 2,
        cloudflareAccountId: sendCloudflareCreds ? cloudflareAccountId.trim() : '',
        cloudflareApiToken: sendCloudflareCreds ? cloudflareApiToken.trim() : '',
        apiKey: apiKey.trim(),
        prompt: prompt.trim(),
        durationSeconds: Number(durationSeconds),
        targetDurationMinutes: Number(targetDurationMinutes),
        voice: selectedVoice,
        voiceStyle,
        uploadedAudioPath: uploadedAudio?.path || null,
        selectedTrackId: selectedTrackId || directorPlan?.soundDesign?.matchedTrack?.id || null,
        bgMusicVolume: Number(bgMusicVolume),
        quality: renderQuality,
        reviewedPlan: planToSend,
      };

      const requestedJobId =
        templateStyle === 'story-mode' && typeof window.crypto?.randomUUID === 'function'
          ? window.crypto.randomUUID()
          : null;
      if (requestedJobId) {
        setResumeJobId(requestedJobId);
        localStorage.setItem(RESUME_JOB_STORAGE_KEY, requestedJobId);
      }

      const res = await fetch('/api/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestedJobId ? { ...payload, jobId: requestedJobId } : payload),
      });

      const data = await res.json();
      if (!res.ok || !data.jobId) {
        if (requestedJobId && res.status >= 400 && res.status < 500 && res.status !== 409) {
          setResumeJobId('');
          localStorage.removeItem(RESUME_JOB_STORAGE_KEY);
        }
        throw new Error(data.error || 'Failed to start video job.');
      }

      addLog(`Job ${data.jobId.slice(0, 8)} started. Streaming progress...`);
      connectToJob(data.jobId, templateStyle === 'story-mode');
    } catch (err) {
      setError(err.message);
      addLog(err.message, 'err');
      setIsGenerating(false);
    }
  }

  async function handleContinueStoryJob() {
    if (!resumeJobId) return;
    const hasGeminiKey = Boolean(apiKey.trim());
    const hasCloudflareCreds = Boolean(cloudflareAccountId.trim() && cloudflareApiToken.trim());
    if (
      (imageProvider === 'gemini' || voiceoverProvider === 'gemini') &&
      !hasGeminiKey
    ) {
      setError('Enter your Gemini API key to continue this saved job.');
      return;
    }
    if (
      (imageProvider === 'cloudflare' || voiceoverProvider === 'cloudflare') &&
      (!hasCloudflareCreds || cloudflareStatus.state !== 'valid')
    ) {
      setError('Verify your Cloudflare connection to continue this saved job.');
      return;
    }
    if (imageProvider === 'hybrid' && !hasGeminiKey && !hasCloudflareCreds) {
      setError('Enter Gemini and/or Cloudflare credentials to continue this saved job.');
      return;
    }
    setError('');
    setProgressMessage('Loading the saved Story Mode checkpoint...');
    setIsGenerating(true);
    try {
      const res = await fetch(`/api/jobs/${resumeJobId}/continue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: apiKey.trim(),
          cloudflareAccountId: cloudflareAccountId.trim(),
          cloudflareApiToken: cloudflareApiToken.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.jobId) {
        if (res.status === 404 || res.status === 409) {
          setResumeJobId('');
          localStorage.removeItem(RESUME_JOB_STORAGE_KEY);
        }
        throw new Error(data.error || 'Could not continue the saved Story Mode job.');
      }
      addLog(
        data.alreadyRunning
          ? 'Reconnected to the running Story Mode job.'
          : 'Continuing Story Mode from the last saved checkpoint.'
      );
      connectToJob(data.jobId, true);
    } catch (err) {
      setError(err.message);
      addLog(err.message, 'err');
      setIsGenerating(false);
    }
  }

  // Edit / Remix an Existing Video or Uploaded Video Clip
  async function handleEditVideoSubmit(e) {
    if (e) e.preventDefault();
    if (!uploadedVideoClip && !activeVideo) {
      setError('Upload a video clip or select an existing video to edit.');
      return;
    }

    const videoToEditPath = uploadedVideoClip?.path || activeVideo?.url?.replace('/videos/', 'output/');
    setIsEditingVideo(true);
    setError('');
    addLog('Exporting video edit with voiceover & audio mix...');

    try {
      const res = await fetch('/api/edit-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: apiKey.trim(),
          videoPath: videoToEditPath,
          voiceoverText: editVoiceoverText,
          voice: selectedVoice,
          voiceStyle,
          bgMusicPath: uploadedAudio?.path || null,
          bgMusicVolume: Number(bgMusicVolume),
          startSec: Number(editStartSec) || 0,
          durationSec: Number(editDurationSec) || 15,
          title: `Remix: ${uploadedVideoClip?.originalName || activeVideo?.title || 'Video'}`,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.video) {
        throw new Error(data.error || 'Failed to edit video');
      }

      setVideos((prev) => [data.video, ...prev]);
      setActiveVideo(data.video);
      addLog(`✓ Video remix exported: ${data.video.filename} (${data.video.durationSeconds}s)`, 'ok');
    } catch (err) {
      setError(err.message);
      addLog(`Edit error: ${err.message}`, 'err');
    } finally {
      setIsEditingVideo(false);
    }
  }

  // Load a video from history with ALL text details into the editor for remixing
  function loadVideoIntoEditor(vid) {
    if (!vid) return;
    setActiveVideo(vid);

    // 1. Recover the original prompt
    const initialPrompt =
      vid.prompt ||
      vid.title ||
      vid.props?.headline ||
      vid.videoPlan?.title ||
      'Video production';
    setPrompt(initialPrompt);

    // 2. Recover voiceover script
    const script =
      vid.voiceoverScript ||
      vid.plan?.voiceoverScript ||
      vid.props?.bullets ||
      vid.props?.subtext ||
      initialPrompt;
    setEditedVoiceoverScript(script);

    // 3. Recover title
    const title = vid.title || vid.plan?.title || vid.props?.headline || 'Video Remix';
    setRemixVideoTitle(title);

    // 4. Recover sound design
    const sound =
      vid.plan?.soundDesign ||
      vid.videoPlan?.soundDesign || {
        moodDescription: 'Atmospheric cinematic soundtrack',
        tempoBpm: 110,
        scale: 'minor',
        beatStyle: 'cinematic-thud',
        waveform: 'mixed',
      };

    // 5. Recover scenes & badges
    const scenes =
      vid.plan?.scenes ||
      vid.videoPlan?.scenes || [
        {
          durationRatio: 1,
          chapterLabel: 'Main Scene',
          elements: [
            { type: 'badge', content: 'REMIX' },
            { type: 'text', content: title },
          ],
        },
      ];

    // 6. Construct full editable directorPlan
    const restoredStyle = vid.templateStyle || vid.plan?.templateStyle || 'motion-graphics';
    const restoredRatio = vid.aspectRatio || vid.plan?.aspectRatio || (vid.height > vid.width ? '9:16' : '16:9');
    setTemplateStyle(restoredStyle);
    setAspectRatio(restoredRatio);

    const fullPlan = {
      templateStyle: restoredStyle,
      aspectRatio: restoredRatio,
      characterBible: vid.plan?.characterBible || null,
      visualDirection: vid.plan?.visualDirection || null,
      visualStoryboard: vid.plan?.visualStoryboard || '',
      title,
      voiceoverScript: script,
      subtitles: vid.plan?.subtitles || script,
      soundDesign: sound,
      scenes,
      chapters: vid.plan?.chapters || [],
    };
    setDirectorPlan(fullPlan);
    setAnalyzedPrompt(initialPrompt);

    // 7. Voice & Tone
    if (vid.voice) setSelectedVoice(vid.voice);
    if (vid.voiceStyle) setVoiceStyle(vid.voiceStyle);

    // 8. Duration
    if (vid.durationSeconds) {
      setDurationSeconds(Math.min(60, vid.durationSeconds));
    }
    setDurationMode(vid.mode === 'longform' ? 'long' : 'short');

    // 9. Audio
    const restoredTrackId = vid.matchedTrack?.id || vid.plan?.soundDesign?.matchedTrack?.id;
    if (restoredTrackId) setSelectedTrackId(restoredTrackId);

    if (vid.uploadedAudioPath) {
      setUploadedAudio({
        path: vid.uploadedAudioPath,
        originalName: 'Uploaded Music Track',
        url: vid.uploadedAudioPath.replace(/.*uploads[/\\]/, '/uploads/'),
      });
    }

    setActiveTab('generator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    addLog(`✓ Loaded all text details for "${title}" for review & editing!`, 'ok');
  }

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div>
          <h1>AI Creative Video Studio</h1>
          <p className="studio-subtitle">
            Gemini story direction and narration, Cloudflare visuals, Remotion animation and editing.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <span className="pill-badge">
            {serverOnline === null
              ? 'Backend: Checking...'
              : serverOnline
              ? 'Backend: Online ✓'
              : 'Backend: Offline ✕'}
          </span>
          <span className="pill-badge">⚡ Instant Multi-Core Engine</span>
        </div>
      </header>

      {/* TABS HEADER */}
      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'generator' ? 'active' : ''}`}
          onClick={() => setActiveTab('generator')}
        >
          🎬 Creative Studio & Generator
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'editor' ? 'active' : ''}`}
          onClick={() => setActiveTab('editor')}
        >
          ✂️ Video Remix & Clip Editor
        </button>
      </div>

      <main className="studio-grid">
        <section className="panel">
          {/* TAB 1: CREATIVE STUDIO GENERATOR */}
          {activeTab === 'generator' && (
            <form onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="gemini-api-key">Gemini API Key (optional with Cloudflare)</label>
                <div className="key-row">
                  <input
                    id="gemini-api-key"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => {
                      setApiKey(e.target.value);
                      if (keyStatus.state !== 'idle') setKeyStatus({ state: 'idle', message: '' });
                    }}
                    placeholder="AIza..."
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button type="button" className="btn btn-ghost" onClick={() => setShowKey((v) => !v)}>
                    {showKey ? 'Hide' : 'Show'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => verifyApiKey(apiKey)}
                    disabled={keyStatus.state === 'checking'}
                  >
                    {keyStatus.state === 'checking' ? 'Checking...' : 'Verify'}
                  </button>
                </div>
                {keyStatus.state === 'valid' && <span className="key-status valid">✓ {keyStatus.message}</span>}
                {keyStatus.state === 'invalid' && <span className="key-status invalid">✕ {keyStatus.message}</span>}
                <div className="hint">Hybrid uses Gemini for spoken narration and 1–2 key images while Cloudflare handles planning and the rest of the visuals—if either runs out of quota, the other takes over.</div>
              </div>

              <div className="field">
                <label htmlFor="image-provider">AI Generation Provider</label>
                <select
                  id="image-provider"
                  value={imageProvider}
                  onChange={(e) => setImageProvider(e.target.value)}
                >
                  <option value="hybrid">Hybrid: Gemini (voice + 1–2 images) + Cloudflare (planning + rest + backup)</option>
                  <option value="cloudflare">Cloudflare Workers AI (planning + FLUX visuals)</option>
                  <option value="gemini">Gemini (planning + image generation)</option>
                </select>
                {imageProvider === 'hybrid' && (
                  <div style={{ marginTop: 8 }}>
                    <label htmlFor="hybrid-gemini-count">Gemini images per video (Cloudflare generates the rest)</label>
                    <select
                      id="hybrid-gemini-count"
                      value={hybridGeminiImageCount}
                      onChange={(e) => setHybridGeminiImageCount(Number(e.target.value))}
                    >
                      <option value={1}>1 Gemini key image + Cloudflare FLUX for remaining cuts</option>
                      <option value={2}>2 Gemini key images + Cloudflare FLUX for remaining cuts</option>
                    </select>
                  </div>
                )}
                {(imageProvider === 'cloudflare' || imageProvider === 'hybrid' || voiceoverProvider === 'cloudflare' || voiceoverProvider === 'hybrid') && (
                  <>
                    <label htmlFor="cloudflare-account-id">Cloudflare Account ID</label>
                    <input
                      id="cloudflare-account-id"
                      type="text"
                      value={cloudflareAccountId}
                      onChange={(e) => {
                        setCloudflareAccountId(e.target.value);
                        setCloudflareStatus({ state: 'idle', message: '' });
                      }}
                      placeholder="Cloudflare account ID"
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <label htmlFor="cloudflare-api-token">Cloudflare API Token</label>
                    <div className="key-row">
                      <input
                        id="cloudflare-api-token"
                        type={showCloudflareToken ? 'text' : 'password'}
                        value={cloudflareApiToken}
                        onChange={(e) => {
                          setCloudflareApiToken(e.target.value);
                          setCloudflareStatus({ state: 'idle', message: '' });
                        }}
                        placeholder="Token with Workers AI Read and Edit permissions"
                        autoComplete="off"
                        spellCheck={false}
                      />
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setShowCloudflareToken((visible) => !visible)}
                      >
                        {showCloudflareToken ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={verifyCloudflareConnection}
                      disabled={cloudflareStatus.state === 'checking'}
                    >
                      {cloudflareStatus.state === 'checking' ? 'Checking...' : 'Verify Cloudflare connection'}
                    </button>
                    {cloudflareStatus.state === 'valid' && (
                      <span className="key-status valid">✓ {cloudflareStatus.message}</span>
                    )}
                    {cloudflareStatus.state === 'invalid' && (
                      <span className="key-status invalid">✕ {cloudflareStatus.message}</span>
                    )}
                    <span className="hint">
                      Verification does not run generation. Cloudflare handles planning (Llama 3.1), FLUX images, and Aura backup narration; Remotion compiles and animates the final MP4 video.{' '}
                      <a href="https://developers.cloudflare.com/workers-ai/get-started/rest-api/" target="_blank" rel="noreferrer">
                        Get your Account ID and API token
                      </a>
                    </span>
                  </>
                )}
                <label htmlFor="voiceover-provider">Spoken narration</label>
                <select
                  id="voiceover-provider"
                  value={voiceoverProvider}
                  onChange={(e) => setVoiceoverProvider(e.target.value)}
                >
                  <option value="hybrid">Hybrid: Gemini Voice (primary) + Cloudflare Aura (auto-backup)</option>
                  <option value="gemini">Gemini TTS (requires Gemini key)</option>
                  <option value="cloudflare">Cloudflare Aura TTS (paid)</option>
                  <option value="captions">Captions only (no generated speech)</option>
                </select>
                {(voiceoverProvider === 'cloudflare' || voiceoverProvider === 'hybrid') && (
                  <span className="hint">Cloudflare Aura is billed at $0.015 per 1,000 characters when used (in Hybrid mode it only runs if Gemini voiceover is unavailable).</span>
                )}
              </div>

              {/* Video Style Template Selector (Pick BEFORE AI Analyze / Generate) */}
              <div className="field">
                <label>Video Style Template</label>
                <div className="template-grid">
                  <button
                    type="button"
                    className={`template-card ${templateStyle === 'motion-graphics' ? 'active' : ''}`}
                    onClick={() => selectTemplate('motion-graphics')}
                  >
                    <span className="template-card-title">🎨 Motion Graphics</span>
                    <span className="template-card-desc">
                      One clear visual per cut, with motion, transitions, labels, and captions in sync
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`template-card story ${templateStyle === 'story-mode' ? 'active' : ''}`}
                    onClick={() => selectTemplate('story-mode')}
                  >
                    <span className="template-card-title">📖 Story Mode</span>
                    <span className="template-card-desc">
                      Story-led montage mixing images, short clips & animation, timed to the voiceover
                    </span>
                  </button>
                </div>

                <div className="template-options-bar">
                  <div className="aspect-pills">
                    <button
                      type="button"
                      className={`aspect-pill ${aspectRatio === '16:9' ? 'active' : ''}`}
                      onClick={() => setAspectRatio('16:9')}
                    >
                      🖥️ 16:9 Widescreen
                    </button>
                    <button
                      type="button"
                      className={`aspect-pill ${aspectRatio === '9:16' ? 'active' : ''}`}
                      onClick={() => setAspectRatio('9:16')}
                    >
                      📱 9:16 Vertical (Shorts)
                    </button>
                  </div>

                  <label className="ai-visuals-check">
                    <input
                      type="checkbox"
                      checked={templateStyle === 'story-mode' || hasCurrentLocalRemotionPlan || includeAiVisuals}
                      disabled={templateStyle === 'story-mode' || hasCurrentLocalRemotionPlan}
                      onChange={(e) => setIncludeAiVisuals(e.target.checked)}
                    />
                    {hasCurrentLocalRemotionPlan
                      ? '🎬 One visual source: Remotion pen animation'
                      : templateStyle === 'story-mode'
                      ? 'Generate Story Scenes'
                        : imageProvider === 'cloudflare' || imageProvider === 'hybrid'
                          ? 'Use one generated scene image per cut'
                          : 'Use generated scene images (up to 3 key scenes)'}
                  </label>
                  {hasCurrentLocalRemotionPlan && (
                    <span className="hint" style={{ fontSize: '0.72rem' }}>
                      The same Remotion-drawn pen, exploded parts, labels, and motion stay together through every beat. Separate generated pen images are disabled because their geometry can conflict with the animation. Gemini can add spoken narration; synchronized subtitles remain.
                    </span>
                  )}
                  {templateStyle === 'motion-graphics' && !hasCurrentLocalRemotionPlan && (
                    <span className="hint" style={{ fontSize: '0.72rem' }}>
                      {includeAiVisuals
                        ? imageProvider === 'hybrid'
                          ? `Hybrid mode uses Gemini for up to ${hybridGeminiImageCount} key scene image(s) + voiceover, and Cloudflare FLUX for remaining cuts (with automatic fallback if either hits quota); Remotion animates the final MP4.`
                          : imageProvider === 'cloudflare'
                            ? `Each cut uses one FLUX image as its subject visual. Remotion adds camera movement, restrained scene labels, transitions, and synchronized subtitles; narration uses ${voiceoverProvider === 'cloudflare' ? 'Cloudflare Aura' : voiceoverProvider === 'gemini' ? 'Gemini' : 'no generated speech'}.`
                            : `Each cut uses one generated image as its subject visual. Remotion adds camera movement, restrained scene labels, transitions, and synchronized subtitles; narration uses ${voiceoverProvider === 'cloudflare' ? 'Cloudflare Aura' : voiceoverProvider === 'gemini' ? 'Gemini' : 'no generated speech'}.`
                        : `AI images are off. Remotion will animate the planned motion-graphics scenes with subtitles; narration uses ${voiceoverProvider === 'cloudflare' ? 'Cloudflare Aura' : voiceoverProvider === 'gemini' ? 'Gemini' : 'no generated speech'}.`}
                    </span>
                  )}
                  {templateStyle === 'story-mode' && (
                    <span className="hint" style={{ fontSize: '0.72rem' }}>
                      Short stories use 4–5 distinct {imageProvider === 'hybrid' ? 'Gemini (1–2 key) + Cloudflare FLUX' : imageProvider === 'cloudflare' ? 'Cloudflare FLUX' : 'Gemini'} scene visuals. Remotion compiles & animates the video{imageProvider === 'hybrid' ? ' (with Cloudflare/Remotion motion keeping every cut moving even if Gemini video quota runs out)' : imageProvider === 'cloudflare' ? '; Cloudflare mode uses FLUX stills + Remotion motion' : ''}. Failed work can continue from its saved checkpoint.
                    </span>
                  )}
                </div>
              </div>

              {/* Natural Creative Prompt (Editable) */}
              <div className="field">
                <label htmlFor="creative-prompt">Creative Director Prompt</label>
                <textarea
                  id="creative-prompt"
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Explain any vision freely: e.g. 'A cinematic video about living in Paris and romanticizing everyday morning moments', 'A high-tech deep dive into AI agent swarms', 'Documentary on ancient Rome', 'My bodybuilding journey'..."
                  required
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <span className="hint">
                    Type instructions, ideas, or exact speech in quotes. Analyze & Review first if you want to inspect the plan; Generate reuses it instead of requesting a second plan.
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ fontSize: '0.8rem', padding: '4px 10px', color: '#38bdf8' }}
                    onClick={handleAnalyzePrompt}
                    disabled={isPlanning}
                  >
                    {isPlanning ? 'Analyzing...' : '🎯 Analyze & Review Plan'}
                  </button>
                </div>
              </div>

              {/* INTERACTIVE FULL PRODUCTION PLAN CARD (Editable details) */}
              {directorPlan && (
                <div className="plan-card">
                  <div className="plan-header">
                    <h3>{(directorPlan.templateStyle || templateStyle) === 'story-mode' ? '🎯 Story Edit & Media Plan' : '🎯 Production Plan & Cinematography Details'}</h3>
                    <span className="badge-tag">
                      {(directorPlan.templateStyle || templateStyle) === 'story-mode' ? '📖 Story Mode' : '🎨 Motion Graphics'} · {directorPlan.aspectRatio || aspectRatio}
                    </span>
                  </div>

                  {/* 1. Overall Visual Storyboard & Cinematography Arc */}
                  {directorPlan.visualStoryboard && (
                    <div className="storyboard-box">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <strong>🎬 Visual Storyboard & Cinematography Arc</strong>
                        <span className="badge-tag" style={{ background: 'rgba(56,189,248,0.2)', color: '#38bdf8' }}>
                          {directorPlan.visualEngine === 'remotion-local'
                            ? 'Single Remotion visual system'
                            : 'AI Directed'}
                        </span>
                      </div>
                      <textarea
                        className="script-editor-box"
                        rows={3}
                        style={{ fontSize: '0.82rem', marginTop: 4, background: 'rgba(0,0,0,0.4)' }}
                        value={directorPlan.visualStoryboard}
                        onChange={(e) => setDirectorPlan({ ...directorPlan, visualStoryboard: e.target.value })}
                        placeholder="Overall visual cinematography narrative..."
                      />
                    </div>
                  )}

                  {/* Story visual direction follows locations, objects, and motifs. */}
                  {(directorPlan.templateStyle || templateStyle) === 'story-mode' && (
                    <div className="character-bible-box">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '0.82rem', color: '#fbbf24', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          🎨 Story World & Visual Direction
                        </strong>
                        <span className="badge-tag" style={{ background: 'rgba(251,191,36,0.16)', color: '#fbbf24', borderColor: 'rgba(251,191,36,0.4)' }}>
                          Shared visual motifs
                        </span>
                      </div>
                      <input
                        type="text"
                        className="script-editor-box"
                        style={{ fontSize: '0.78rem', padding: '6px 10px', minHeight: 34 }}
                        value={directorPlan.visualDirection?.artStyle || ''}
                        onChange={(e) =>
                          setDirectorPlan({
                            ...directorPlan,
                            visualDirection: {
                              ...(directorPlan.visualDirection || {}),
                              artStyle: e.target.value,
                            },
                          })
                        }
                        placeholder="Visual treatment (default: original 2D animation with expressive linework)..."
                      />
                      <input
                        type="text"
                        className="script-editor-box"
                        style={{ fontSize: '0.78rem', padding: '6px 10px', minHeight: 34 }}
                        value={(directorPlan.visualDirection?.recurringMotifs || []).join(', ')}
                        onChange={(e) =>
                          setDirectorPlan({
                            ...directorPlan,
                            visualDirection: {
                              ...(directorPlan.visualDirection || {}),
                              recurringMotifs: e.target.value.split(',').map((motif) => motif.trim()).filter(Boolean),
                            },
                          })
                        }
                        placeholder="Recurring visual motifs (separate with commas)"
                      />
                    </div>
                  )}

                  {/* 2. Editable Title */}
                  <div>
                    <div className="plan-label">🎬 Video Title / Headline:</div>
                    <input
                      type="text"
                      className="script-editor-box"
                      value={remixVideoTitle || directorPlan.title || ''}
                      onChange={(e) => setRemixVideoTitle(e.target.value)}
                    />
                  </div>

                  {/* 3. Editable Voiceover Script */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <div className="plan-label" style={{ margin: 0 }}>
                        🗣️ Extracted Spoken Dialogue (No prompt instructions spoken!):
                      </div>
                      <span className="badge-tag">
                        {(editedVoiceoverScript || '').split(/\s+/).filter(Boolean).length} words · ~
                        {Math.ceil((editedVoiceoverScript || '').split(/\s+/).filter(Boolean).length / 2.5)}s
                      </span>
                    </div>
                    <textarea
                      className="script-editor-box"
                      rows={3}
                      value={editedVoiceoverScript}
                      onChange={(e) => setEditedVoiceoverScript(e.target.value)}
                    />
                    <span className="hint" style={{ fontSize: '0.75rem' }}>
                      Instructions like "make a video", "talking about" are excluded. Only these words will be spoken by the voice actor.
                    </span>
                  </div>

                  {/* 4. Curated Background Music Selector & Player */}
                  <div
                    style={{
                      background: 'rgba(255,255,255,0.03)',
                      padding: '12px',
                      borderRadius: 10,
                      border: '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <div className="plan-label" style={{ color: '#38bdf8', margin: 0 }}>
                        🎵 Background Soundtrack (Auto-Matched by Genre):
                      </div>
                      {directorPlan.soundDesign?.genre && (
                        <span className="scene-layout-tag">
                          {directorPlan.soundDesign.genre.toUpperCase()} · {directorPlan.soundDesign.tempoBpm || 88} BPM
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '0.82rem', color: '#cbd5e1', marginBottom: 8 }}>
                      {directorPlan.soundDesign?.moodDescription || 'Atmospheric cinematic sub-bass beat'}
                    </div>

                    {curatedTracks.length > 0 && (
                      <div className="track-picker-row">
                        <select
                          className="track-picker-select"
                          value={selectedTrackId || directorPlan.soundDesign?.matchedTrack?.id || curatedTracks[0]?.id}
                          onChange={(e) => setSelectedTrackId(e.target.value)}
                        >
                          {curatedTracks.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} ({t.genre.toUpperCase()} · {t.bpm} BPM) — {t.description}
                            </option>
                          ))}
                        </select>

                        {/* Inline Audio Player Preview */}
                        {(() => {
                          const currentT =
                            curatedTracks.find((t) => t.id === (selectedTrackId || directorPlan.soundDesign?.matchedTrack?.id)) ||
                            curatedTracks[0];
                          if (!currentT) return null;
                          return (
                            <div style={{ marginTop: 4 }}>
                              <audio
                                key={currentT.id}
                                controls
                                src={'/audio/library/' + currentT.filename}
                                style={{ width: '100%', height: 28 }}
                              />
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Long-Form Chapter Breakdown Summary */}
                  {Array.isArray(directorPlan.chapters) && directorPlan.chapters.length > 1 && (
                    <div className="storyboard-box" style={{ borderColor: 'rgba(16, 185, 129, 0.35)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <strong style={{ color: '#10b981', margin: 0 }}>
                          📚 Long-Form Multi-Chapter Outline ({directorPlan.chapters.length} Chapters)
                        </strong>
                        <span className="badge-tag">
                          ~{directorPlan.estimatedMinutes || targetDurationMinutes}m target ·{' '}
                          {directorPlan.chapters.reduce((sum, ch) => sum + String(ch.narration || '').split(/\s+/).filter(Boolean).length, 0)} words
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 190, overflowY: 'auto' }}>
                        {directorPlan.chapters.map((ch, cIdx) => (
                          <div key={cIdx} style={{ fontSize: '0.78rem', padding: '6px 8px', background: 'rgba(0,0,0,0.28)', borderRadius: 6 }}>
                            <strong style={{ color: '#e2e8f0', display: 'inline', textTransform: 'none', marginRight: 6 }}>
                              Ch {cIdx + 1}: {ch.title}
                            </strong>
                            <span style={{ color: '#94a3b8' }}>
                              ({String(ch.narration || '').split(/\s+/).filter(Boolean).length} words · {ch.scenes?.length || 1} scenes)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 5. Detailed Scene-by-Scene Visual Breakdown & Descriptions */}
                  {directorPlan.scenes && directorPlan.scenes.length > 0 && (
                    <div>
                      <div className="plan-label" style={{ marginBottom: 8 }}>
                        🎨 Scene-by-Scene Visual Direction & Cinematography:
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {directorPlan.scenes.map((s, idx) => {
                          const layoutLabels = {
                            'story-frame': '🎬 Story Beat',
                            'bubble-stage': '🫧 Kinetic Words + Floating Bubbles',
                            'split-showcase': '⚖️ Split Artwork Showcase',
                            'split-left': '⚖️ Split Stage',
                            'split-right': '⚖️ Split Stage',
                            'card-wave': '🃏 Floating Showcase Cards',
                            'orbital-stage': '⭕ Orbital Focus Badge',
                            'kinetic-hero': '⚡ Kinetic Title',
                            'quote-card': '💬 Quote Card',
                            'metric-grid': '📈 Metric Grid',
                            'story-bullets': '📌 Story Highlights',
                            centered: '🎯 Full-Bleed Canvas',
                          };
                          const label = layoutLabels[s.layout] || s.elements?.[0]?.type || s.layout || 'Cut';
                          const themeMode = s.canvas?.mode ? s.canvas.mode.toUpperCase() : 'CUSTOM';
                          const transType = s.transition?.type ? ` · 🎞️ ${s.transition.type}` : '';
                          const isStoryScene = (directorPlan.templateStyle || templateStyle) === 'story-mode';
                          const mediaType = s.mediaType || 'image';
                          const mediaLabel = mediaType === 'video' ? '🎥 VIDEO' : mediaType === 'animation' ? '✨ ANIMATION' : '🖼️ IMAGE';

                          return (
                            <div key={idx} className="scene-card-block">
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#38bdf8' }}>
                                  SCENE {idx + 1}
                                </span>
                                <span className="scene-layout-tag">{isStoryScene ? `${mediaLabel} · ` : ''}{themeMode} · {label}{transType}</span>
                              </div>

                              {isStoryScene && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, minWidth: 105 }}>
                                    Media for beat:
                                  </span>
                                  <select
                                    value={mediaType}
                                    onChange={(e) => {
                                      const selectedMedia = e.target.value;
                                      const updatedScenes = directorPlan.scenes.map((scene, sceneIndex) => {
                                        if (sceneIndex === idx) {
                                          return { ...scene, mediaType: selectedMedia };
                                        }
                                        if (
                                          selectedMedia !== 'image' &&
                                          (scene.mediaType === 'video' || scene.mediaType === 'animation')
                                        ) {
                                          return { ...scene, mediaType: 'image' };
                                        }
                                        return scene;
                                      });
                                      setDirectorPlan({ ...directorPlan, scenes: updatedScenes });
                                    }}
                                  >
                                    <option value="image">Generated image + camera motion</option>
                                    <option value="video">Generated short video</option>
                                    <option value="animation">Generated animation</option>
                                  </select>
                                  {s.mediaReason && (
                                    <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{s.mediaReason}</span>
                                  )}
                                </div>
                              )}
                              {isStoryScene && (
                                <div className="hint" style={{ fontSize: '0.68rem', marginTop: 4 }}>
                                  Only one generated video/animation clip per story to conserve Gemini requests; keep the most important turning point moving.
                                </div>
                              )}

                              {isStoryScene && s.narrationCue && (
                                <div style={{ marginTop: 6, padding: '7px 9px', borderRadius: 6, background: 'rgba(56,189,248,0.07)' }}>
                                  <span style={{ fontSize: '0.68rem', color: '#7dd3fc', textTransform: 'uppercase', fontWeight: 700 }}>
                                    Voiceover segment · timing basis
                                  </span>
                                  <div style={{ fontSize: '0.78rem', color: '#e2e8f0', marginTop: 2 }}>{s.narrationCue}</div>
                                </div>
                              )}

                              {/* Scene Visual Cinematography Description */}
                              <div>
                                <span style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600, display: 'block', marginBottom: 2 }}>
                                  {directorPlan.visualEngine === 'remotion-local'
                                    ? 'Remotion Visual Stage:'
                                    : 'Visual Scene Description (Lighting, Camera, Motion):'}
                                </span>
                                <textarea
                                  className="scene-desc-textarea"
                                  rows={2}
                                  value={s.sceneDescription || ''}
                                  placeholder="Describe the cinematography, lighting, and motion graphics for this scene..."
                                  readOnly={directorPlan.visualEngine === 'remotion-local'}
                                  onChange={(e) => {
                                    const updatedScenes = [...directorPlan.scenes];
                                    updatedScenes[idx] = { ...updatedScenes[idx], sceneDescription: e.target.value };
                                    setDirectorPlan({ ...directorPlan, scenes: updatedScenes });
                                  }}
                                />
                              </div>

                              {directorPlan.visualEngine === 'remotion-local' ? (
                                <div className="hint" style={{ fontSize: '0.7rem', color: '#7dd3fc' }}>
                                  Remotion diagram stage: {s.remotionVisual?.stage || 'custom'} · no generated image needed
                                </div>
                              ) : (
                                <div>
                                  <span style={{ fontSize: '0.7rem', color: '#fbbf24', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700, display: 'block', marginBottom: 2 }}>
                                    🖼️ Generated Scene Image Prompt:
                                  </span>
                                  <textarea
                                    className="scene-desc-textarea"
                                    rows={2}
                                    value={s.imagePrompt || ''}
                                    placeholder="Describe the actual subject, object, or action that should be visible in this scene..."
                                    onChange={(e) => {
                                      const updatedScenes = [...directorPlan.scenes];
                                      updatedScenes[idx] = { ...updatedScenes[idx], imagePrompt: e.target.value };
                                      setDirectorPlan({ ...directorPlan, scenes: updatedScenes });
                                    }}
                                  />
                                </div>
                              )}

                              {!isStoryScene && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: '0.75rem', color: '#cbd5e1', fontWeight: 600, minWidth: 60 }}>
                                  Headline:
                                </span>
                                <input
                                  type="text"
                                  style={{
                                    flex: 1,
                                    background: 'rgba(0,0,0,0.3)',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    borderRadius: 6,
                                    color: '#fff',
                                    fontSize: '0.82rem',
                                    padding: '4px 8px',
                                  }}
                                  value={
                                    s.narrationCue ||
                                    s.elements?.find((el) => ['word-cascade', 'split-showcase', 'kinetic-contrast', 'orbital-badge', 'hero-statement', 'kinetic-title', 'quote-card', 'character-spotlight'].includes(el.type))?.content ||
                                    s.elements?.[1]?.content ||
                                    s.elements?.[0]?.content ||
                                    ''
                                  }
                                  onChange={(e) => {
                                    const updatedScenes = [...directorPlan.scenes];
                                    const targetEl =
                                      updatedScenes[idx].elements?.find((el) => ['word-cascade', 'split-showcase', 'kinetic-contrast', 'orbital-badge', 'hero-statement', 'kinetic-title', 'quote-card'].includes(el.type)) ||
                                      updatedScenes[idx].elements?.[1] ||
                                      updatedScenes[idx].elements?.[0];
                                    if (updatedScenes[idx].narrationCue !== undefined && (!updatedScenes[idx].elements || updatedScenes[idx].elements.length === 0)) {
                                      updatedScenes[idx] = { ...updatedScenes[idx], narrationCue: e.target.value };
                                    } else if (targetEl) {
                                      targetEl.content = e.target.value;
                                    }
                                    setDirectorPlan({ ...directorPlan, scenes: updatedScenes });
                                  }}
                                />
                              </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Voice Actor & Style */}
              <div className="two-col">
                <div className="field">
                  <label htmlFor="voice-select">Voice Actor</label>
                  <select id="voice-select" value={selectedVoice} onChange={(e) => setSelectedVoice(e.target.value)}>
                    {VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} — {v.desc}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="style-select">Delivery Tone</label>
                  <select id="style-select" value={voiceStyle} onChange={(e) => setVoiceStyle(e.target.value)}>
                    {VOICE_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Custom Song / Music Upload */}
              <div className="field">
                <label>Custom Song / Track (Optional — Replaces AI Audio)</label>
                <div className="audio-upload-box">
                  {uploadedAudio ? (
                    <div className="audio-file-row">
                      <div>
                        <div className="audio-file-name">🎵 {uploadedAudio.originalName}</div>
                        <div className="audio-file-meta">Length: {uploadedAudio.durationSeconds || 'Audio'}s · Ready to mix</div>
                        <audio src={uploadedAudio.url} controls style={{ height: 26, marginTop: 4, width: '100%' }} />
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ color: 'var(--danger)', fontSize: '0.78rem' }}
                        onClick={removeUploadedAudio}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div>
                      <input
                        ref={audioInputRef}
                        type="file"
                        accept="audio/*,.mp3,.wav,.m4a"
                        onChange={handleAudioUpload}
                        disabled={isUploadingAudio}
                        style={{ fontSize: '0.82rem' }}
                      />
                      <span className="hint" style={{ display: 'block', marginTop: 4 }}>
                        If uploaded, this track replaces the AI-synthesized audio and loops at 22% volume under speech.
                      </span>
                    </div>
                  )}

                  {uploadedAudio && (
                    <div style={{ marginTop: 6 }}>
                      <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Music Volume: {Math.round(bgMusicVolume * 100)}% (Ducked under speech)
                      </label>
                      <input
                        type="range"
                        min={0.05}
                        max={0.8}
                        step={0.05}
                        value={bgMusicVolume}
                        onChange={(e) => setBgMusicVolume(Number(e.target.value))}
                        style={{ width: '100%' }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Video Format & Render Speed */}
              <div className="two-col">
                <div className="field">
                  <label>Video Length Mode</label>
                  <select value={durationMode} onChange={(e) => setDurationMode(e.target.value)}>
                    <option value="short">Quick Short (10s – 30s)</option>
                    <option value="long">Long-Form YouTube (3m – 30m with Chapters)</option>
                  </select>
                </div>

                <div className="field">
                  <label>Render Speed / Resolution</label>
                  <div className="quality-toggle">
                    <button
                      type="button"
                      className={`quality-btn ${renderQuality === 'fast' ? 'active' : ''}`}
                      onClick={() => setRenderQuality('fast')}
                    >
                      ⚡ Fast Draft (720p 2x Speed)
                    </button>
                    <button
                      type="button"
                      className={`quality-btn ${renderQuality === 'high' ? 'active' : ''}`}
                      onClick={() => setRenderQuality('high')}
                    >
                      🎬 High Quality (1080p)
                    </button>
                  </div>
                </div>
              </div>

              {durationMode === 'short' ? (
                <div className="field">
                  <label htmlFor="short-dur">Target Speech Length</label>
                  <select
                    id="short-dur"
                    value={durationSeconds}
                    onChange={(e) => setDurationSeconds(Number(e.target.value))}
                  >
                    <option value={10}>~10 Seconds</option>
                    <option value={15}>~15 Seconds (Standard short)</option>
                    <option value={20}>~20 Seconds</option>
                    <option value={30}>~30 Seconds</option>
                  </select>
                </div>
              ) : (
                <div className="field">
                  <label htmlFor="long-dur">Target YouTube Length</label>
                  <select
                    id="long-dur"
                    value={targetDurationMinutes}
                    onChange={(e) => setTargetDurationMinutes(Number(e.target.value))}
                  >
                    <option value={3}>~3 Minutes (Mini doc / Quick recap)</option>
                    <option value={5}>~5 Minutes (Standard YouTube video)</option>
                    <option value={10}>~10 Minutes (Optimal watch time)</option>
                    <option value={15}>~15 Minutes (Full deep dive)</option>
                    <option value={30}>~30 Minutes (Documentary / Podcast)</option>
                  </select>
                </div>
              )}

              {/* Action Buttons */}
              <div className="action-row" style={{ marginTop: 18 }}>
                <button type="submit" className="btn btn-primary" disabled={isGenerating}>
                  {isGenerating
                    ? `Rendering (${progress}%)...`
                    : directorPlan
                    ? '🚀 Render Video with Reviewed Plan'
                    : '⚡ 1-Click Fast Render'}
                </button>
                {isGenerating && (
                  <button type="button" className="btn btn-ghost" onClick={cancelGeneration}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

          {/* TAB 2: VIDEO REMIX & CLIP EDITOR */}
          {activeTab === 'editor' && (
            <form onSubmit={handleEditVideoSubmit}>
              <div className="field">
                <label>1. Upload Any Video Clip (MP4, MOV, WebM)</label>
                <div className="audio-upload-box">
                  {uploadedVideoClip ? (
                    <div>
                      <div className="audio-file-name">🎬 {uploadedVideoClip.originalName}</div>
                      <div className="audio-file-meta">
                        {uploadedVideoClip.durationSeconds}s · {uploadedVideoClip.width}×{uploadedVideoClip.height}
                      </div>
                      <video
                        src={uploadedVideoClip.url}
                        controls
                        style={{ width: '100%', maxHeight: 160, borderRadius: 8, marginTop: 6 }}
                      />
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ color: 'var(--danger)', fontSize: '0.78rem', marginTop: 6 }}
                        onClick={() => setUploadedVideoClip(null)}
                      >
                        Change Video Clip
                      </button>
                    </div>
                  ) : (
                    <div>
                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/*,.mp4,.mov,.webm,.mkv"
                        onChange={handleVideoClipUpload}
                        disabled={isUploadingVideoClip}
                      />
                      <span className="hint" style={{ display: 'block', marginTop: 4 }}>
                        Upload any video clip (e.g. 3D character footage, b-roll, phone recording). You can overlay AI speech or music!
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="field">
                <label htmlFor="edit-voiceover">2. Add AI Voiceover Narration (Optional)</label>
                <textarea
                  id="edit-voiceover"
                  rows={3}
                  value={editVoiceoverText}
                  onChange={(e) => setEditVoiceoverText(e.target.value)}
                  placeholder="Enter script text for Gemini 3.8 Flash TTS to speak over the video..."
                />
              </div>

              <div className="two-col">
                <div className="field">
                  <label htmlFor="edit-voice-select">Voice Actor</label>
                  <select
                    id="edit-voice-select"
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                  >
                    {VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="edit-tone-select">Tone</label>
                  <select
                    id="edit-tone-select"
                    value={voiceStyle}
                    onChange={(e) => setVoiceStyle(e.target.value)}
                  >
                    {VOICE_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="two-col">
                <div className="field">
                  <label htmlFor="edit-start">Trim Start (Seconds)</label>
                  <input
                    id="edit-start"
                    type="number"
                    min={0}
                    value={editStartSec}
                    onChange={(e) => setEditStartSec(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="edit-dur">Trim Duration (Seconds)</label>
                  <input
                    id="edit-dur"
                    type="number"
                    min={2}
                    value={editDurationSec}
                    onChange={(e) => setEditDurationSec(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="action-row" style={{ marginTop: 18 }}>
                <button type="submit" className="btn btn-primary" disabled={isEditingVideo}>
                  {isEditingVideo ? 'Processing Remix...' : '⚡ Export Edited Video (Fast)'}
                </button>
              </div>
            </form>
          )}

          {/* Progress Bar */}
          {(isGenerating || progress === 100) && progressMessage && (
            <div className="progress-wrap" role="status" style={{ marginTop: 20 }}>
              <div className="progress-header">
                <span>{progressMessage}</span>
                <strong>{progress}%</strong>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="status-box status-error" role="alert" style={{ marginTop: 16 }}>
              {error}
            </div>
          )}
          {resumeJobId && !isGenerating && (
            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleContinueStoryJob}
                disabled={
                  isGenerating ||
                  ((imageProvider === 'gemini' || voiceoverProvider === 'gemini') && !apiKey.trim()) ||
                  ((imageProvider === 'cloudflare' || voiceoverProvider === 'cloudflare') &&
                    cloudflareStatus.state !== 'valid') ||
                  (imageProvider === 'hybrid' && !apiKey.trim() && (!cloudflareAccountId.trim() || !cloudflareApiToken.trim()))
                }
              >
                ▶ Continue Story Mode from saved progress
              </button>
              <div className="hint" style={{ marginTop: 5, fontSize: '0.72rem' }}>
                Completed images, clips, narration, and renders are reused; only unfinished steps are retried.
              </div>
            </div>
          )}

          {/* Activity Logs */}
          {logs.length > 0 && (
            <div className="activity-log" aria-label="Live activity log" style={{ marginTop: 16 }}>
              {logs.map((entry, idx) => (
                <div key={idx} className={`activity-line ${entry.type}`}>
                  [{entry.time}] {entry.text}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* RIGHT PANEL - VIDEO PREVIEW & HISTORY WITH 1-CLICK REMIX */}
        <section className="panel">
          {activeVideo ? (
            <>
              <video
                key={activeVideo.url}
                className={`player-frame ${(activeVideo.aspectRatio === '9:16' || activeVideo.height > activeVideo.width) ? 'portrait' : ''}`}
                controls
                playsInline
                preload="metadata"
                autoPlay
                src={activeVideo.url}
              />
              <div className="video-meta">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <h2>{activeVideo.title || activeVideo.filename}</h2>
                    {activeVideo.mode && <span className="badge-tag">{activeVideo.mode}</span>}
                  </div>
                  <span className="hint">
                    {Math.floor(activeVideo.durationSeconds / 60)}m {activeVideo.durationSeconds % 60}s ·{' '}
                    {activeVideo.voice ? `Voice: ${activeVideo.voice} · ` : ''}
                    Created {new Date(activeVideo.createdAt).toLocaleTimeString()}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ color: '#38bdf8', borderColor: 'rgba(56,189,248,0.4)' }}
                    onClick={() => loadVideoIntoEditor(activeVideo)}
                  >
                    ✏️ Remix / Edit
                  </button>
                  <a href={activeVideo.url} download={activeVideo.filename} className="btn btn-ghost">
                    Download MP4
                  </a>
                </div>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <p>Your generated or edited 16:9 video will stream and preview here.</p>
            </div>
          )}

          {videos.length > 0 && (
            <div className="history-section">
              <h3>Recent Videos</h3>
              <div className="history-list">
                {videos.map((vid) => (
                  <div
                    key={vid.id}
                    className={`history-card ${activeVideo?.id === vid.id ? 'active' : ''}`}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer', flex: 1 }}
                      onClick={() => setActiveVideo(vid)}
                    >
                      <div className="history-title">{vid.title || vid.filename}</div>
                      <div className="history-meta">
                        {Math.floor(vid.durationSeconds / 60)}m {vid.durationSeconds % 60}s ·{' '}
                        {vid.mode || 'video'} · {new Date(vid.createdAt).toLocaleTimeString()}
                      </div>
                    </button>
                    <button
                      type="button"
                      className="edit-btn"
                      onClick={() => loadVideoIntoEditor(vid)}
                    >
                      ✏️ Edit
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
