/**
 * Clipr - Frontend Application
 * Handles UI interactions, API communication, and progress updates
 */

// API Base URL
const API_BASE = '';

// State
let currentVideoInfo = null;
let audioOnly = false;
let pollInterval = null;

// DOM Elements
const elements = {
    urlInput: document.getElementById('urlInput'),
    fetchBtn: document.getElementById('fetchBtn'),
    previewSection: document.getElementById('previewSection'),
    videoThumbnail: document.getElementById('videoThumbnail'),
    videoDuration: document.getElementById('videoDuration'),
    videoTitle: document.getElementById('videoTitle'),
    videoAuthor: document.getElementById('videoAuthor'),
    videoViews: document.getElementById('videoViews'),
    qualitySelect: document.getElementById('qualitySelect'),
    formatVideo: document.getElementById('formatVideo'),
    formatAudio: document.getElementById('formatAudio'),
    downloadBtn: document.getElementById('downloadBtn'),
    downloadsList: document.getElementById('downloadsList'),
    downloadsSection: document.getElementById('downloadsSection'),
    openFolderBtn: document.getElementById('openFolderBtn'),
    toastContainer: document.getElementById('toastContainer')
};

// ========== Event Listeners ==========

document.addEventListener('DOMContentLoaded', () => {
    // URL input events
    elements.fetchBtn.addEventListener('click', fetchVideoInfo);
    elements.urlInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') fetchVideoInfo();
    });

    // Auto-paste on focus
    elements.urlInput.addEventListener('focus', async () => {
        if (elements.urlInput.value === '' && navigator.clipboard) {
            try {
                const text = await navigator.clipboard.readText();
                if (isYouTubeUrl(text)) {
                    elements.urlInput.value = text;
                    showToast('URL pasted from clipboard', 'success');
                }
            } catch (e) {
                // Clipboard access denied, ignore
            }
        }
    });

    // Format toggle
    elements.formatVideo.addEventListener('click', () => setFormat('video'));
    elements.formatAudio.addEventListener('click', () => setFormat('audio'));

    // Download
    elements.downloadBtn.addEventListener('click', startDownload);
    elements.openFolderBtn.addEventListener('click', openFolder);

    // Start polling
    startProgressPolling();

    // Add input animation
    elements.urlInput.addEventListener('input', () => {
        if (elements.urlInput.value.length > 0) {
            elements.urlInput.parentElement.classList.add('has-value');
        } else {
            elements.urlInput.parentElement.classList.remove('has-value');
        }
    });
});

// ========== Helpers ==========

function isYouTubeUrl(url) {
    // Any http(s) link (or bare domain) is accepted; the server decides if it can be downloaded.
    url = (url || '').trim();
    return /^https?:\/\/\S+$/i.test(url) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url);
}

// ========== API Functions ==========

async function fetchVideoInfo() {
    const url = elements.urlInput.value.trim();
    if (!url) {
        showToast('Please paste a video link', 'error');
        shakeElement(elements.urlInput.parentElement);
        return;
    }

    if (!isYouTubeUrl(url)) {
        showToast('Please enter a valid link (http/https)', 'error');
        shakeElement(elements.urlInput.parentElement);
        return;
    }

    setLoading(true);

    try {
        const response = await fetch(`${API_BASE}/api/info`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to fetch video info');
        }

        currentVideoInfo = data.video;
        displayVideoInfo(data.video);
        showToast('Video found!', 'success');

    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        setLoading(false);
    }
}

async function startDownload() {
    if (!currentVideoInfo) return;

    const quality = elements.qualitySelect.value || null;

    try {
        elements.downloadBtn.disabled = true;
        elements.downloadBtn.innerHTML = `
            <span class="btn-loader" style="position: relative; opacity: 1;"></span>
            <span>Getting link...</span>
        `;

        const response = await fetch(`${API_BASE}/api/download`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                url: currentVideoInfo.url,
                quality: quality,
                audioOnly: audioOnly
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to get download link');
        }

        // Check if we got a direct download URL (Vercel serverless mode)
        if (data.downloadUrl) {
            showToast('Opening download...', 'success');

            // Create a temporary link and click it to download
            const link = document.createElement('a');
            link.href = data.downloadUrl;
            link.download = `${data.title || 'video'}.${audioOnly ? 'mp3' : 'mp4'}`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            if (data.message) {
                showToast(data.message, 'success');
            }
        } else if (data.downloadId) {
            // Traditional server mode with progress tracking
            showToast('Download started!', 'success');
            startProgressPolling();
        }

        // Reset button
        resetDownloadButton();

    } catch (error) {
        showToast(error.message, 'error');
        resetDownloadButton();
    } finally {
        elements.downloadBtn.disabled = false;
    }
}

function resetDownloadButton() {
    elements.downloadBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7,10 12,15 17,10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        <span>Download Now</span>
    `;
}

async function fetchDownloads() {
    try {
        const response = await fetch(`${API_BASE}/api/downloads`);
        const data = await response.json();

        if (data.downloads) {
            updateDownloadsList(data.downloads);
        }
    } catch (error) {
        // Silently fail
    }
}

async function openFolder() {
    try {
        await fetch(`${API_BASE}/api/open-folder`, { method: 'POST' });
        showToast('Opening downloads folder...', 'success');
    } catch (error) {
        showToast('Could not open folder', 'error');
    }
}

// ========== UI Functions ==========

function displayVideoInfo(video) {
    elements.videoThumbnail.src = video.thumbnail;
    elements.videoDuration.textContent = video.duration_formatted;
    elements.videoTitle.textContent = video.title;
    elements.videoAuthor.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
        </svg>
        ${escapeHtml(video.author)}
    `;
    elements.videoViews.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
            <circle cx="12" cy="12" r="3"/>
        </svg>
        ${formatViews(video.views)}
    `;

    // Populate quality options
    elements.qualitySelect.innerHTML = '<option value="">Best Available</option>';
    video.qualities.forEach(quality => {
        const option = document.createElement('option');
        option.value = quality;
        option.textContent = quality;
        elements.qualitySelect.appendChild(option);
    });

    elements.previewSection.classList.remove('hidden');

    // Scroll to preview
    setTimeout(() => {
        elements.previewSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
}

function setFormat(format) {
    audioOnly = format === 'audio';

    elements.formatVideo.classList.toggle('active', !audioOnly);
    elements.formatAudio.classList.toggle('active', audioOnly);

    // Disable quality selection for audio
    elements.qualitySelect.disabled = audioOnly;
    if (audioOnly) {
        elements.qualitySelect.value = '';
    }
}

function setLoading(loading) {
    if (loading) {
        elements.fetchBtn.classList.add('loading');
        elements.fetchBtn.disabled = true;
    } else {
        elements.fetchBtn.classList.remove('loading');
        elements.fetchBtn.disabled = false;
    }
}

function updateDownloadsList(downloads) {
    if (downloads.length === 0) {
        elements.downloadsList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                        <polyline points="7,10 12,15 17,10"/>
                        <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                </div>
                <p>No active downloads</p>
                <span>Paste a URL above to get started</span>
            </div>
        `;
        return;
    }

    elements.downloadsList.innerHTML = downloads.map(download => `
        <div class="download-item" data-id="${download.id}">
            <div class="download-header">
                <span class="download-title">${escapeHtml(download.title)}</span>
                <span class="download-status ${download.status}">${download.status}</span>
            </div>
            <div class="progress-container">
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${download.progress}%"></div>
                </div>
            </div>
            <p class="download-message">${escapeHtml(download.message)}</p>
        </div>
    `).join('');
}

function startProgressPolling() {
    // Clear existing interval
    if (pollInterval) {
        clearInterval(pollInterval);
    }

    // Poll every second
    pollInterval = setInterval(async () => {
        await fetchDownloads();
    }, 1000);

    // Initial fetch
    fetchDownloads();
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icon = type === 'success'
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20,6 9,17 4,12"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';

    toast.innerHTML = `
        <span style="width: 20px; height: 20px; color: var(--${type});">${icon}</span>
        <span class="toast-message">${escapeHtml(message)}</span>
    `;

    elements.toastContainer.appendChild(toast);

    // Remove after 4 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100px)';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

function shakeElement(el) {
    el.style.animation = 'shake 0.5s ease';
    setTimeout(() => el.style.animation = '', 500);
}

// ========== Utility Functions ==========

function formatViews(views) {
    if (views >= 1000000000) {
        return (views / 1000000000).toFixed(1) + 'B views';
    } else if (views >= 1000000) {
        return (views / 1000000).toFixed(1) + 'M views';
    } else if (views >= 1000) {
        return (views / 1000).toFixed(1) + 'K views';
    }
    return views + ' views';
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Add shake animation
const style = document.createElement('style');
style.textContent = `
    @keyframes shake {
        0%, 100% { transform: translateX(0); }
        10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
        20%, 40%, 60%, 80% { transform: translateX(5px); }
    }
`;
document.head.appendChild(style);
