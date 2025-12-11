// ---------- Firebase Konfiqurasiyası ----------
const firebaseConfig = {
  apiKey: "AIzaSyAEfVsHRBoB0uWQhcTsSpVdr7mPEJ8WF90", 
  authDomain: "ex-studio-12.firebaseapp.com",
  databaseURL: "https://ex-studio-12-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "ex-studio-12",
  storageBucket: "ex-studio-12.firebasestorage.app",
  messagingSenderId: "62093082805",
  appId: "1:62093082805:web:a52b1b3fa4793f08df3efc",
  measurementId: "G-HZFMBTJZQQ"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const database = firebase.database();
const storage = firebase.storage();

// ---------- Qlobal Dəyişənlər ----------
const displayedGalleryUrls = new Set();
let lastGalleryKey = null;
let lastGalleryTimestamp = null;
let isGalleryLoading = false;
const GALLERY_PAGE_SIZE = 50;
let currentGalleryUid = null;
let activeContextMenuItem = null;
let currentGallerySort = 'newest';
let currentGalleryFormat = 'all';
let currentGallerySearch = '';

// Çoxlu Seçim üçün
let isSelectionMode = false;
let selectedItems = new Set();

let lastFeedbackTimestamp = null;
let lastFeedbackKey = null;
let isFeedbackLoading = false;
const FEEDBACK_PAGE_SIZE = 20;

let currentFeedbackSort = 'newest';

// ---------- TEMA DƏYİŞDİRİCİ LOGİKASI ----------
const themeToggleBtn = document.getElementById('themeToggleBtn');

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
}

function toggleTheme() {
  const currentTheme = document.documentElement.dataset.theme || 'dark';
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  setTheme(newTheme);
}

themeToggleBtn.addEventListener('click', toggleTheme);

// ---------- DİL VƏ TƏRCÜMƏ SİSTEMİ ----------
let currentLang = 'en';
let translations = {};

function translate(key) {
  return (translations[currentLang] && translations[currentLang][key])
       ? translations[currentLang][key]
       : (translations['en'] && translations['en'][key]) 
       ? translations['en'][key] 
       : key;
}

function setLanguage(lang) {
  if (!translations[lang]) lang = 'en'; 
  currentLang = lang;
  localStorage.setItem('userLanguage', lang);
  document.documentElement.lang = lang;

  document.querySelectorAll('[data-lang-key]').forEach(el => {
    const key = el.dataset.langKey;
    const translation = translate(key);
    
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      if (el.placeholder !== undefined) {
        el.placeholder = translation;
      }
    } else if (el.tagName === 'LABEL' && el.htmlFor) {
        el.textContent = translation;
    } else {
      el.textContent = translation;
    }
  });

  document.querySelectorAll('#langMenu button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });

  updateDynamicText();

  const outputFormatSelect = document.getElementById('outputFormatSelect');
  const qualitySlider = document.getElementById('qualitySlider');
  const qualityValueDisplay = document.getElementById('qualityValueDisplay');
  if (outputFormatSelect && outputFormatSelect.value === 'image/png') {
      qualityValueDisplay.textContent = translate('converterQualityLossless');
  }

  document.querySelectorAll('.feedback-action-btn').forEach(btn => {
    btn.textContent = translate('feedbackReplyButton');
  });

  document.querySelectorAll('.feedback-toggle-replies-btn').forEach(btn => {
    const currentText = btn.textContent;
    const countMatch = currentText.match(/\((\d+)\)/);
    const count = countMatch ? countMatch[1] : 0; 
    const feedbackItem = btn.closest('.feedback-item');
    if (!feedbackItem) return;
    const repliesContainer = feedbackItem.querySelector('.feedback-replies-container');
    const isHidden = !repliesContainer || repliesContainer.classList.contains('hidden');
    btn.textContent = isHidden 
        ? `${translate('feedbackViewReplies')} (${count})`
        : `${translate('feedbackHideReplies')} (${count})`;
  });

  document.querySelectorAll('.feedback-reply-form button[type="submit"]').forEach(btn => {
    btn.textContent = translate('feedbackSendReply');
  });
  
  document.querySelectorAll('.like-btn').forEach(btn => {
    btn.title = btn.classList.contains('liked')
        ? translate('feedbackUnlike')
        : translate('feedbackLike');
  });
}

function updateDynamicText() {
    const user = auth.currentUser;
    const profileNameEl = document.getElementById("profileName");
    if (profileNameEl) {
        if (user) {
            profileNameEl.textContent = user.displayName || translate('profileNameDefault');
        } else {
            profileNameEl.textContent = translate('profileNotLoggedIn');
        }
    }
}

// ---------- ROUTING VƏ SƏHİFƏ YÜKLƏNMƏSİ ----------

function toggleMobileMenu() {
    document.querySelector('.sidebar').classList.toggle('open');
    document.getElementById('mobileOverlay').classList.toggle('hidden');
    document.body.classList.toggle('no-scroll');
}

function closeMobileMenu() {
    document.querySelector('.sidebar').classList.remove('open');
    document.getElementById('mobileOverlay').classList.add('hidden');
    document.body.classList.remove('no-scroll');
}

// === DƏYİŞDİRİLDİ (galleryZone yükləmə məntiqi) ===
function showZone(id) {
  document.querySelectorAll(".zone").forEach(zone => zone.classList.remove('active-zone'));
  const zoneToShow = document.getElementById(id);

  if (zoneToShow) {
    zoneToShow.classList.add('active-zone');
    window.location.hash = id;
  } else {
    document.getElementById('converterZone').classList.add('active-zone');
    window.location.hash = 'converterZone';
    id = 'converterZone';
  }

  if (id === 'feedbackZone') {
    if (!isFeedbackLoading && !lastFeedbackKey) {
        loadFeedback();
    }
  }
  if (id === 'galleryZone') {
    const user = auth.currentUser;
    // Bu, hər dəfə düyməyə basanda qalereyanı məcburi yeniləyir
    loadUserGallery(user ? user.uid : null, true); 
  }
  if (id === 'profileZone') {
    loadProfileData();
    updateDynamicText();
  }
}

function handleRouting() {
  const hash = window.location.hash.substring(1);
  if (hash && document.getElementById(hash)) {
    showZone(hash);
  } else {
    showZone('converterZone');
  }
}

window.addEventListener('DOMContentLoaded', async () => {
    
    try {
        const response = await fetch('translations.json');
        if (!response.ok) {
            throw new Error('Tərcümə fayllarını yükləmək mümkün olmadı!');
        }
        translations = await response.json();
    } catch (error) {
        console.error(error);
        alert('Səhifə məzmununu yükləmək mümkün olmadı. Zəhmət olmasa səhifəni yeniləyin.');
        return; 
    }

    const savedLang = localStorage.getItem('userLanguage');
    const browserLang = navigator.language.split('-')[0];
    let initialLang = 'en';
    
    if (savedLang) {
      initialLang = savedLang;
    } else if (translations[browserLang]) {
      initialLang = browserLang;
    }
    
    setLanguage(initialLang);
    
    handleRouting();

    const profileModal = document.getElementById('userProfileModal');
    if (profileModal) {
      profileModal.addEventListener('click', (e) => {
        if (e.target.id === 'userProfileModal') {
          closeUserProfileModal();
        }
      });
    }

    const profilePicInput = document.getElementById('profilePicInput');
    if (profilePicInput) {
        profilePicInput.addEventListener('change', function(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    document.getElementById('profilePicPreview').src = e.target.result;
                }
                reader.readAsDataURL(file);
            }
        });
    }

    setupDragAndDrop();
    // Mövcud DOMContentLoaded daxilində:
    const pngInput = document.getElementById('pngInput');
    if (pngInput) {
        pngInput.addEventListener('change', handleFileSelectForEditor);
    }
    setupGalleryContextMenu();
    
    document.getElementById('hamburgerBtn').addEventListener('click', toggleMobileMenu);
    document.getElementById('mobileOverlay').addEventListener('click', closeMobileMenu);
    document.querySelector('.sidebar ul').addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') {
            closeMobileMenu();
        }
    });

    const qualitySlider = document.getElementById('qualitySlider');
    const qualityValueDisplay = document.getElementById('qualityValueDisplay');
    const outputFormatSelect = document.getElementById('outputFormatSelect');

    if (qualitySlider && qualityValueDisplay) {
        qualitySlider.addEventListener('input', () => {
            const percentage = Math.round(qualitySlider.value * 100);
            qualityValueDisplay.textContent = `${percentage}%`;
        });
    }

    if (outputFormatSelect && qualitySlider && qualityValueDisplay) {
        outputFormatSelect.addEventListener('change', () => {
            if (outputFormatSelect.value === 'image/png') {
                qualitySlider.disabled = true;
                qualityValueDisplay.textContent = translate('converterQualityLossless');
            } else {
                qualitySlider.disabled = false;
                const percentage = Math.round(qualitySlider.value * 100);
                qualityValueDisplay.textContent = `${percentage}%`;
            }
        });
        if (outputFormatSelect.value === 'image/png') {
            qualitySlider.disabled = true;
            qualityValueDisplay.textContent = translate('converterQualityLossless');
        }
    }
    
    const langSwitcherBtn = document.getElementById('langSwitcherBtn');
    const langMenu = document.getElementById('langMenu');
    const profileMenu = document.getElementById('profileMenu');
    const profileBtn = document.querySelector('.profile-icon');

    langSwitcherBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        langMenu.classList.toggle('hidden');
        profileMenu.classList.add("hidden");
    });

    langMenu.addEventListener('click', (e) => {
        if(e.target.closest('button[data-lang]')) {
            langMenu.classList.add('hidden');
        }
    });

    const searchInput = document.getElementById('gallerySearchInput');
    let searchTimeout = null;
    
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            const query = searchInput.value.trim();
            if (query !== currentGallerySearch) {
                currentGallerySearch = query;
                loadUserGallery(auth.currentUser ? auth.currentUser.uid : null, true);
            }
        }, 500);
    });

    document.addEventListener('click', (e) => {
        const contextMenu = document.getElementById('galleryContextMenu');
        if (!contextMenu.classList.contains('hidden') && !contextMenu.contains(e.target)) {
            contextMenu.classList.add('hidden');
            activeContextMenuItem = null;
        }

        if (!langMenu.classList.contains('hidden') && !langMenu.contains(e.target) && !langSwitcherBtn.contains(e.target)) {
            langMenu.classList.add('hidden');
        }
        if (!profileMenu.classList.contains('hidden') && !profileMenu.contains(e.target) && !profileBtn.contains(e.target)) {
            profileMenu.classList.add('hidden');
        }
    });
});

window.addEventListener('popstate', (event) => {
    if (event.state && event.state.zone) {
        showZone(event.state.zone);
    } else {
        handleRouting();
    }
});

// ---------- AUTH VƏ İSTİFADƏÇİ FUNKSİYALARI ----------

function toggleProfileMenu() {
  document.getElementById("profileMenu").classList.toggle("hidden");
  document.getElementById("langMenu").classList.add("hidden");
}

function logout() {
  auth.signOut().then(() => {
    showCustomAlert(translate('alertLoggedOut')); 
    const avatarEl = document.getElementById("profileAvatar");
    avatarEl.src = "default.png";
    delete avatarEl.dataset.cached;
    document.getElementById("profileName").textContent = translate('profileNotLoggedIn');
    clearProfileData(); 
    showZone("converterZone");
  });
}

async function googleLogin() {
  const provider = new firebase.auth.GoogleAuthProvider();
  try {
    const result = await auth.signInWithPopup(provider);
    const user = result.user;
    document.getElementById("profileName").textContent = user.displayName || translate('profileNameDefault');
    document.getElementById("profileAvatar").src = user.photoURL || "default.png";

    await mergeLocalToRemote(user.uid);
    loadUserGallery(user.uid, true);
    
    showZone("profileZone");
  } catch (error) {
    showCustomAlert(translate('alertLoginFailed') + error.message);
  }
}

auth.onAuthStateChanged(async (user) => {
  if (user) {
    const avatarEl = document.getElementById("profileAvatar");
    if (user.photoURL && !avatarEl.dataset.cached) {
      avatarEl.src = user.photoURL;
      avatarEl.dataset.cached = "true";
    } else if (!user.photoURL) {
      avatarEl.src = "default.png";
    }

    loadProfileData(user);
    updateDynamicText();
  
    try {
      await mergeLocalToRemote(user.uid);
      // HESABA DAXİL OLANDA MƏCBURİ YENİLƏMƏ
      loadUserGallery(user.uid, true);
      
    } catch (e) {
      console.error('Could not load user gallery on auth change:', e);
      loadUserGallery(user.uid, true);
    }
  } else {
    clearProfileData();
    updateDynamicText();
    loadUserGallery(null, true);
    currentGalleryUid = null;
    lastGalleryKey = null;
    lastFeedbackKey = null;
    lastFeedbackTimestamp = null;
  }
});

// ---------- QALEREYA VƏ YÜKLƏMƏ FUNKSİYALARI ----------

async function downloadAsEx(url) {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `ex_image_${Date.now()}.ex`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  } catch (error) {
    console.error("Download failed:", error);
    showCustomAlert(translate('alertDownloadFailed'));
  }
}

function copyToClipboard(text) {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'absolute';
    el.style.left = '-9999px';
    document.body.appendChild(el);
    el.select();
    try {
        document.execCommand('copy');
        showCustomAlert(translate('alertUrlCopied'));
    } catch (err) {
        console.error('Failed to copy text', err);
    }
    document.body.removeChild(el);
}

async function shareImage(url) {
    if (navigator.share) {
        try {
            await navigator.share({
                title: 'Image from EX Studio',
                text: 'Check out this image I converted/uploaded with EX Studio!',
                url: url
            });
        } catch (err) {
            console.error('Share failed:', err);
            if (err.name !== 'AbortError') {
                 showCustomAlert(translate('alertShareFailed'));
            }
        }
    } else {
        showCustomAlert(translate('alertShareNotSupported'));
        copyToClipboard(url);
    }
}

async function deleteImage(url, itemElement, dbKey) {
  const confirmation = await showAsyncConfirm({
      title: translate('confirmDeleteImage'),
      message: '',
      confirmText: translate('confirmDelete'),
      cancelText: translate('confirmCancel'),
      isDanger: true
  });

  if (!confirmation) return;

  const user = auth.currentUser;

  if (user && dbKey && dbKey !== 'null' && dbKey !== '') { 
    // Path A: Logged in, DB item
    database.ref(`user_galleries/${user.uid}/${dbKey}`).remove()
      .then(() => {
        itemElement.remove();
        displayedGalleryUrls.delete(url);
      })
      .catch(err => {
        console.error("Firebase delete error:", err);
        showCustomAlert(translate('alertDeleteDBFailed'));
      });
  } else if (!user) { 
    // Path B: Guest, Local item
    const key = `exgallery_local`;
    try {
      let gallery = JSON.parse(localStorage.getItem(key)) || [];
      gallery = gallery.filter(item => item.url !== url);
      localStorage.setItem(key, JSON.stringify(gallery));
      itemElement.remove();
      displayedGalleryUrls.delete(url);
    } catch (err) {
      showCustomAlert(translate('alertDeleteLocalFailed'));
    }
  } else { 
    // Path C: Logged in, BUT local item (dbKey is empty/null) OR legacy item
    let deleted = false;
    const localKey = 'exgallery_local';
    try {
      let gallery = JSON.parse(localStorage.getItem(localKey)) || [];
      const initialLength = gallery.length;
      gallery = gallery.filter(item => item.url !== url);
      if (gallery.length < initialLength) {
        localStorage.setItem(localKey, JSON.stringify(gallery));
        deleted = true;
      }
    } catch (err) { /* ignore */ }
    
    if (user && !deleted) { 
        const legacyKey = `exgallery_${user.uid}`;
        try {
          let gallery = JSON.parse(localStorage.getItem(legacyKey)) || [];
          const initialLength = gallery.length;
          gallery = gallery.filter(imageUrl => imageUrl !== url);
          if (gallery.length < initialLength) {
            localStorage.setItem(legacyKey, JSON.stringify(gallery));
            deleted = true;
          }
        } catch(e) { /* ignore */ }
    }
    
    if (deleted) {
        itemElement.remove();
        displayedGalleryUrls.delete(url);
    } else {
        console.error("Could not find image to delete in any local storage for logged-in user.");
        showCustomAlert(translate('alertDeleteLocalFailed'));
    }
  }
}

// ========== SAĞ KLİK MENYUSU FUNKSİYALARI ==========

function setupGalleryContextMenu() {
    const menu = document.getElementById('galleryContextMenu');
    const gallery = document.getElementById('galleryPreview');

    gallery.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        
        const item = e.target.closest('.gallery-item');
        
        if (isSelectionMode) {
            if (item) {
                const itemKey = item.dataset.key;
                if (!selectedItems.has(itemKey)) {
                    toggleItemSelection(item, itemKey);
                }
            }
            if (selectedItems.size === 0) {
                return;
            }
            activeContextMenuItem = null; 
            menu.querySelector('[data-action="view"]').style.display = 'none';
            menu.querySelector('[data-action="rename"]').style.display = 'none';
            menu.querySelector('[data-action="properties"]').style.display = 'none';
            menu.querySelector('[data-action="share"]').style.display = 'block';
            menu.querySelector('[data-action="share"]').disabled = false;
            menu.querySelector('[data-action="download"]').style.display = 'block';
            menu.querySelector('[data-action="download"]').disabled = false;
            menu.querySelector('[data-action="delete"]').style.display = 'block';
            menu.querySelector('[data-action="delete"]').disabled = false;

            const deleteBtnText = menu.querySelector('[data-action="delete"] span[data-lang-key="contextDelete"]');
            const count = selectedItems.size;
            deleteBtnText.textContent = `${translate('galleryDeleteSelected').split('(')[0]} (${count})`;
        } 
        else {
            if (!item) return;
            activeContextMenuItem = item;
            menu.querySelectorAll('button').forEach(btn => {
                btn.style.display = 'block';
                btn.disabled = false;
            });
            menu.querySelector('[data-action="delete"] span[data-lang-key="contextDelete"]').textContent = translate('contextDelete');
        }

        menu.style.top = `${e.clientY}px`;
        menu.style.left = `${e.clientX}px`;
        menu.classList.remove('hidden');

        if (e.clientY + menu.offsetHeight > window.innerHeight) {
            menu.style.top = `${e.clientY - menu.offsetHeight}px`;
        }
        if (e.clientX + menu.offsetWidth > window.innerWidth) {
            menu.style.left = `${e.clientX - menu.offsetWidth}px`;
        }
    });

    menu.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button || button.disabled) return; 

        const action = button.dataset.action;

        if (isSelectionMode) {
            switch (action) {
                case 'download':
                    downloadSelectedItems();
                    break;
                case 'share':
                    shareSelectedItems();
                    break;
                case 'delete':
                    deleteSelectedItems();
                    break;
            }
        } 
        else {
            if (!activeContextMenuItem) return;
            const data = activeContextMenuItem.dataset;
            const itemElement = activeContextMenuItem;

            switch (action) {
                case 'view':
                    openModal(data.url);
                    break;
                case 'rename':
                    renameImage(itemElement);
                    break;
                case 'properties':
                    showProperties(itemElement);
                    break;
                case 'share':
                    shareImage(data.url);
                    break;
                case 'download':
                    downloadAsEx(data.url);
                    break;
                case 'delete':
                    deleteImage(data.url, itemElement, data.dbKey);
                    break;
            }
        }

        menu.classList.add('hidden');
        activeContextMenuItem = null;
    });
}
async function renameImage(item) {
    const user = auth.currentUser;
    const { dbKey, name } = item.dataset;
    
    const fileExtension = name.split('.').pop();
    const fileNameWithoutExtension = name.substring(0, name.lastIndexOf('.'));
    
    const newName = await showAsyncPrompt({
        title: translate('alertRenamePrompt'),
        message: `(İndiki ad: ${name})`,
        confirmText: translate('profileSaveButton'),
        cancelText: translate('confirmCancel'),
        defaultValue: fileNameWithoutExtension
    });

    if (!newName || newName.trim() === '' || newName === fileNameWithoutExtension) return;
    
    const finalName = newName.trim() + '.' + fileExtension;

    if (!user) {
        const gallery = JSON.parse(localStorage.getItem('exgallery_local')) || [];
        const itemUrl = item.dataset.url;
        const itemIndex = gallery.findIndex(i => i.url === itemUrl);

        if (itemIndex > -1) {
            gallery[itemIndex].name = finalName;
            localStorage.setItem('exgallery_local', JSON.stringify(gallery));
            item.dataset.name = finalName;
            showCustomAlert(translate('alertChangesSaved'));
        }
        return;
    }

    if (!dbKey || item.dataset.isLegacy === 'true') return;

    database.ref(`user_galleries/${user.uid}/${dbKey}/name`).set(finalName)
        .then(() => {
            item.dataset.name = finalName;
            showCustomAlert(translate('alertChangesSaved'));
        })
        .catch(e => {
            console.error("Rename failed:", e);
            showCustomAlert(translate('alertRenameFailed'));
        });
}

function showProperties(item) {
    const { name, size, timestamp, url, format, width, height, isLegacy } = item.dataset;
    if (isLegacy === 'true') return;

    const content = document.getElementById('propertiesContent');
    
    let formattedSize = translate('propertiesUnknown');
    if (size && size !== 'null' && size !== '') {
        const sizeInBytes = parseInt(size);
        if (!isNaN(sizeInBytes)) {
            if (sizeInBytes < 1024) {
                formattedSize = `${sizeInBytes} B`;
            } else if (sizeInBytes < 1024 * 1024) {
                formattedSize = `${(sizeInBytes / 1024).toFixed(2)} KB`;
            } else {
                formattedSize = `${(sizeInBytes / 1024 / 1024).toFixed(2)} MB`;
            }
        }
    }
    
    let formattedDate = translate('propertiesUnknown');
    if (timestamp && timestamp !== 'null' && timestamp !== '') {
        try {
            formattedDate = new Date(timestamp).toLocaleString(currentLang);
        } catch (e) {
            formattedDate = timestamp;
        }
    }
    
    const fileFormat = format || name.split('.').pop().toUpperCase() || translate('propertiesUnknown');
    
    const dimensions = (width && height && width !== 'null' && height !== 'null') 
        ? `${width} × ${height} px` 
        : translate('propertiesUnknown');

    content.innerHTML = `
        <p><strong>${translate('propertiesName')}:</strong> ${name}</p>
        <p><strong>${translate('propertiesFormat')}:</strong> ${fileFormat}</p>
        <p><strong>${translate('propertiesSize')}:</strong> ${formattedSize}</p>
        <p><strong>${translate('propertiesUploadDate')}:</strong> ${formattedDate}</p>
        <p><strong>Dimensions:</strong> ${dimensions}</p>
        <p><strong>${translate('propertiesURL')}:</strong> <span style="word-break: break-all;">${url}</span></p>
    `;

    document.getElementById('propertiesModal').classList.remove('hidden');
}

function closePropertiesModal(event) {
    if (event && event.target.id !== 'propertiesModal' && event.target.id !== 'propertiesCloseBtn') {
        return; 
    }
    document.getElementById('propertiesModal').classList.add('hidden');
}

function createGalleryItem(itemData, dbKey = null) {
  
  let url, name, size, timestamp, format, width, height, isLegacy;

  if (typeof itemData === 'string') {
      url = itemData;
      name = 'image.ex';
      size = null;
      timestamp = null;
      format = null;
      width = null;
      height = null;
      isLegacy = true;
  } else {
      url = itemData.url;
      name = itemData.name || 'image.ex';
      size = itemData.size || null;
      timestamp = itemData.timestamp || null;
      format = itemData.format || null;
      width = itemData.width || null;
      height = itemData.height || null;
      isLegacy = false;
  }

  if (!url || displayedGalleryUrls.has(url)) {
    return null;
  } else {
    displayedGalleryUrls.add(url);
  }

  const item = document.createElement("div");
  item.className = "gallery-item";
  item.style.backgroundImage = `url(${url})`;

  const itemKey = dbKey || url;
  item.dataset.key = itemKey;
  item.dataset.dbKey = dbKey || '';
  item.dataset.url = url;
  item.dataset.name = name;
  item.dataset.size = size || '';
  item.dataset.timestamp = timestamp || '';
  item.dataset.format = format || '';
  item.dataset.width = width || '';
  item.dataset.height = height || '';
  item.dataset.isLegacy = isLegacy;

  item.addEventListener('click', (e) => {
      if (isSelectionMode) {
          toggleItemSelection(item, itemKey);
      } else {
          openModal(url);
      }
  });

  return item;
}

function handleGalleryUpload(blob, file) {
    const user = auth.currentUser;
    const preview = document.getElementById("galleryPreview");

    if (user) {
        const formData = new FormData();
        formData.append("file", blob);
        formData.append("upload_preset", "exstudio");
        formData.append("folder", `exstudio/${user.uid}`);
        formData.append("public_id", `ex_${Date.now()}`);
        
        fetch("https://api.cloudinary.com/v1_1/dtimuphza/image/upload", {
            method: "POST",
            body: formData
        })
        .then(res => res.json())
        .then(data => {
            const url = data && (data.secure_url || data.url);
            if (url) {
                const galleryRef = database.ref(`user_galleries/${user.uid}`);
                const newImageRef = galleryRef.push();
                
                const uploadData = {
                    name: file.name,
                    size: data.bytes,
                    timestamp: data.created_at,
                    format: data.format,
                    width: data.width,
                    height: data.height,
                    url: url
                };

                (async () => {
                    try {
                        await newImageRef.set(uploadData);
                        const item = createGalleryItem(uploadData, newImageRef.key);
                        if (item) {
                            const emptyMsg = preview.querySelector('p');
                            if (emptyMsg) emptyMsg.remove();
                            preview.prepend(item);
                        }
                    } catch (e) {
                        console.error("Error saving to Firebase DB:", e);
                        showCustomAlert(translate('alertUploadSaveFailed'));
                    }
                })();
            } else {
                console.error('Cloudinary response invalid:', data);
                showCustomAlert(translate('alertUploadFailed'));
            }
        })
        .catch(err => {
            console.error('Cloudinary upload error:', err);
            showCustomAlert(translate('alertUploadFailed'));
        });
    } else {
        const reader2 = new FileReader();
        reader2.onload = function(ev) {
            const dataUrl = ev.target.result;
            const key = 'exgallery_local';
            try {
                let gallery = JSON.parse(localStorage.getItem(key)) || [];
                const uploadData = {
                    name: file.name,
                    size: blob.size,
                    timestamp: new Date().toISOString(),
                    format: file.type,
                    url: dataUrl
                };
                gallery.push(uploadData);
                localStorage.setItem(key, JSON.stringify(gallery));
                
                const item = createGalleryItem(uploadData, null);
                if (item) {
                    const emptyMsg = preview.querySelector('p');
                    if (emptyMsg) emptyMsg.remove();
                    preview.prepend(item);
                }

            } catch (e) {
                console.error('Error saving local gallery:', e);
            }
        };
        reader2.readAsDataURL(blob);
    }
}

function uploadGallery(files) {
  if (!files || files.length === 0) return;

  Array.from(files).forEach(file => {
    if (!file.type.startsWith('image/')) return; 

    const reader = new FileReader();
    reader.onload = function(e) {
      const img = new Image();
      img.src = e.target.result;
      img.onload = function() {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 50) data[i + 3] = 0;
        }
        ctx.putImageData(imageData, 0, 0);
        
        canvas.toBlob((blob) => {
            handleGalleryUpload(blob, file); 
        }, "image/webp", 0.8);
      };
    };
    reader.readAsDataURL(file);
  });
}

function triggerGalleryUpload() {
    const files = document.getElementById("galleryUpload").files;
    uploadGallery(files);
}

function mergeLocalToRemote(uid) {
  if (!uid) return Promise.resolve(); 
  
  const localKey = `exgallery_local`;
  let local;
  try {
      local = JSON.parse(localStorage.getItem(localKey)) || [];
  } catch (e) {
      console.error("Failed to parse local gallery", e);
      localStorage.removeItem(localKey);
      return Promise.resolve();
  }
  
  if (!local || local.length === 0) {
    return Promise.resolve();
  }

  console.log(`Merging ${local.length} local images to remote DB...`);

  const uploadPromises = local.map(item => {
    if (typeof item !== 'object' || !item.url) return Promise.resolve(null);

    return fetch(item.url)
      .then(res => res.blob())
      .then(blob => {
        const form = new FormData();
        form.append('file', blob);
        form.append('upload_preset', 'exstudio');
        form.append('folder', `exstudio/${uid}`);
        form.append('public_id', `ex_${Date.now()}_${Math.random().toString(36).slice(2,8)}`);
        return fetch('https://api.cloudinary.com/v1_1/dtimuphza/image/upload', {
          method: 'POST',
          body: form
        }).then(r => r.json())
          .then(data => {
            if (data.secure_url) {
                return {
                    name: item.name || `merged_${Date.now()}.${data.format || 'ex'}`,
                    size: data.bytes,
                    timestamp: data.created_at,
                    format: data.format,
                    width: data.width,
                    height: data.height,
                    url: data.secure_url
                };
            }
            return null;
          })
          .catch(err => { console.error('Cloudinary upload during merge failed:', err); return null; });
      });
  });

  return Promise.all(uploadPromises).then(itemsToSave => {
    const goodItems = itemsToSave.filter(i => !!i);
    if (goodItems.length === 0) {
        localStorage.removeItem(localKey);
        return;
    }

    const galleryRef = database.ref(`user_galleries/${uid}`);
    const savePromises = goodItems.map(itemData => {
        const newRef = galleryRef.push();
        return newRef.set(itemData);
    });
    
    return Promise.all(savePromises)
        .then(() => {
            console.log('Local guest gallery successfully merged to Firebase DB.');
            localStorage.removeItem(localKey);
        })
        .catch(e => {
            console.error('Error saving merged URLs to Firebase DB:', e);
        });
  }).catch(err => console.error('Error during merge uploads:', err));
}

function handleGalleryFilterChange(forceReload = false) {
    currentGallerySort = document.getElementById('gallerySort').value;
    currentGalleryFormat = document.getElementById('galleryFormatFilter').value;
    if (currentGallerySearch !== '' && !forceReload) {
        loadUserGallery(auth.currentUser ? auth.currentUser.uid : null, true);
    } else {
        loadUserGallery(auth.currentUser ? auth.currentUser.uid : null, forceReload);
    }
}

function processGalleryArray(galleryArray) {
    
    let filtered = galleryArray.filter(item => {
        if (currentGalleryFormat === 'all') return true;
        
        const name = (typeof item === 'string') ? 'image.ex' : (item.name || 'image.ex');
        const ext = name.split('.').pop().toLowerCase();
        
        if (currentGalleryFormat === 'ex' && (ext === 'ex' || ext === 'webp')) return true;
        if (currentGalleryFormat === 'jpeg' && (ext === 'jpg' || ext === 'jpeg')) return true;
        if (currentGalleryFormat === 'png' && ext === 'png') return true;
        return false;
    });

    return filtered.sort((a, b) => {
        const itemA = (typeof a === 'string') ? { timestamp: 0, name: 'z', size: 0 } : (a || { timestamp: 0, name: 'z', size: 0 });
        const itemB = (typeof b === 'string') ? { timestamp: 0, name: 'z', size: 0 } : (b || { timestamp: 0, name: 'z', size: 0 });

        const nameA = itemA.name || 'z';
        const nameB = itemB.name || 'z';
        const sizeA = itemA.size || 0;
        const sizeB = itemB.size || 0;
        const timeA = new Date(itemA.timestamp || 0).getTime();
        const timeB = new Date(itemB.timestamp || 0).getTime();

        switch (currentGallerySort) {
            case 'newest':
                return timeB - timeA;
            case 'oldest':
                return timeA - timeB;
            case 'name-az':
                return nameA.localeCompare(nameB);
            case 'name-za':
        return nameB.localeCompare(nameA);
            case 'size-high':
                return sizeB - sizeA;
            case 'size-low':
                return sizeA - sizeB;
            default:
                return timeB - timeA;
        }
    });
}

function migrateUserLocalToDB(uid, localData) {
    if (!localData || localData.length === 0) {
        loadUserGallery(uid);
        return;
    }
    
    console.warn(`Migrating ${localData.length} images from legacy localStorage to DB for user ${uid}...`);
    const preview = document.getElementById("galleryPreview");
    preview.innerHTML = `<p style='opacity:0.7;'>${translate('galleryMigrating')}</p>`;

    const galleryRef = database.ref(`user_galleries/${uid}`);
    
    const savePromises = localData.map(url => {
        const newRef = galleryRef.push();
        const newData = {
            url: url,
            name: `migrated_${Date.now()}.ex`,
            size: null,
            timestamp: new Date().toISOString()
        };
        return newRef.set(newData);
    });

    Promise.all(savePromises)
        .then(() => {
            console.log("Migration complete!");
            localStorage.removeItem(`exgallery_${uid}`);
            loadUserGallery(uid, true);
        })
        .catch(e => {
            console.error("Migration failed:", e);
            preview.innerHTML = "";
            localData.reverse().forEach(url => {
                 const item = createGalleryItem(url, null);
                 preview.appendChild(item);
            });
        });
}

// === DƏYİŞDİRİLDİ (Yükləmə xətası düzəldildi) ===
function loadUserGallery(uid, forceReload = false) {
    const preview = document.getElementById("galleryPreview");
    const loadMoreBtn = document.getElementById("loadMoreGalleryBtn");

    if (forceReload) {
        // Məcburi yeniləmə zamanı, 'isGalleryLoading' statusunu
        // sıfırla ki, yeni yükləmə başlaya bilsin.
        preview.innerHTML = "";
        displayedGalleryUrls.clear();
        lastGalleryKey = null;
        lastGalleryTimestamp = null;
        isGalleryLoading = false; // BU ƏSAS DÜZƏLİŞDİR
        loadMoreBtn.classList.add('hidden');
    }

    if (isGalleryLoading) return; // Əgər hələ də yüklənirsə (və force deyil) gözlə
    isGalleryLoading = true;
    loadMoreBtn.disabled = true;

    // Yükləmə mətnini yalnız qalereya boş olduqda göstər
    if (preview.innerHTML === "") {
        preview.innerHTML = `<p style='opacity:0.7;'>${translate('galleryLoading')}</p>`;
    }
    
    currentGalleryUid = uid;

    if (!uid) {
        // ... (qonaq istifadəçi məntiqi - dəyişməyib)
        const key = `exgallery_local`;
        let gallery = [];
        try {
            gallery = JSON.parse(localStorage.getItem(key)) || [];
        } catch (e) { console.error("Failed to parse local gallery", e); }

        const filteredGallery = gallery.filter(item => {
            const name = (item.name || 'image.ex').toLowerCase();
            const format = (item.format || 'image/webp').toLowerCase();
            
            const matchesSearch = name.includes(currentGallerySearch.toLowerCase());
            
            let matchesFormat = false;
            if (currentGalleryFormat === 'all') matchesFormat = true;
            else if (currentGalleryFormat === 'ex' && (format.includes('webp') || name.endsWith('.ex'))) matchesFormat = true;
            else if (currentGalleryFormat === 'jpeg' && (format.includes('jpeg') || name.endsWith('.jpg'))) matchesFormat = true;
            else if (currentGalleryFormat === 'png' && (format.includes('png') || name.endsWith('.png'))) matchesFormat = true;
            
            return matchesSearch && matchesFormat;
        });

        const processedGallery = processGalleryArray(filteredGallery);
        
        preview.innerHTML = "";
        if (processedGallery.length === 0) {
            preview.innerHTML = `<p style='opacity:0.7;'>${translate('galleryEmptyGuest')}</p>`;
        } else {
            processedGallery.forEach(item => {
                const itemElement = createGalleryItem(item, null); 
                if(itemElement) preview.appendChild(itemElement);
            });
        }
        isGalleryLoading = false;
        loadMoreBtn.classList.add('hidden');
        return;
    }

    // --- Daxil olmuş istifadəçi məntiqi ---
    let queryRef = database.ref(`user_galleries/${uid}`);

    if (currentGallerySearch) {
        queryRef = queryRef.orderByChild('name')
                           .startAt(currentGallerySearch)
                           .endAt(currentGallerySearch + '\uf8ff')
                           .limitToFirst(50);
        
        loadMoreBtn.classList.add('hidden');

    } 
    else {
        queryRef = queryRef.orderByChild('timestamp')
                           .limitToLast(GALLERY_PAGE_SIZE + (lastGalleryKey ? 1 : 0));

        if (lastGalleryTimestamp) {
            queryRef = queryRef.endAt(lastGalleryTimestamp, lastGalleryKey);
        }
    }

    queryRef.once('value')
        .then(snapshot => {
            // Yalnız "Loading..." mətni varsa təmizlə
            if (preview.innerHTML.includes(translate('galleryLoading'))) {
                preview.innerHTML = "";
            }

            if (!snapshot.exists() && preview.innerHTML === "") {
                preview.innerHTML = `<p style='opacity:0.7;'>${translate('galleryEmpty')}</p>`;
                isGalleryLoading = false;
                return;
            }

            const galleryArray = [];
            snapshot.forEach(childSnapshot => {
                if (childSnapshot.key === lastGalleryKey && !currentGallerySearch) {
                    return;
                }
                let item = childSnapshot.val();
                item.__fbKey = childSnapshot.key;
                galleryArray.push(item);
            });

            const filteredArray = galleryArray.filter(item => {
                if (currentGalleryFormat === 'all') return true;
                const name = (item.name || 'image.ex').toLowerCase();
                const format = (item.format || '').toLowerCase();
                
                if (currentGalleryFormat === 'ex' && (format.includes('webp') || name.endsWith('.ex'))) return true;
                if (currentGalleryFormat === 'jpeg' && (format.includes('jpeg') || name.endsWith('.jpg'))) return true;
                if (currentGalleryFormat === 'png' && (format.includes('png') || name.endsWith('.png'))) return true;
                return false;
            });
            
            const processedGallery = processGalleryArray(filteredArray);

            if (processedGallery.length === 0 && preview.innerHTML === "") {
                preview.innerHTML = `<p style='opacity:0.7;'>${translate('galleryEmpty')}</p>`;
            }
            
            if (!currentGallerySearch && processedGallery.length > 0) {
                const firstItem = processedGallery[0];
                lastGalleryKey = firstItem.__fbKey;
                lastGalleryTimestamp = firstItem.timestamp;

                if (galleryArray.length > GALLERY_PAGE_SIZE) {
                    loadMoreBtn.classList.remove('hidden');
                    loadMoreBtn.disabled = false;
                } else {
                    loadMoreBtn.classList.add('hidden');
                    if(preview.children.length > 0) {
                        loadMoreBtn.insertAdjacentHTML('afterend', `<p id="noMoreItemsMsg" style='opacity:0.7; text-align: center;'>${translate('galleryNoMoreItems')}</p>`);
                        setTimeout(() => document.getElementById('noMoreItemsMsg')?.remove(), 3000);
                    }
                }
            } else {
                 loadMoreBtn.classList.add('hidden');
            }
            
            processedGallery.forEach(item => {
                const itemElement = createGalleryItem(item, item.__fbKey);
                if (itemElement) {
                    preview.appendChild(itemElement);
                }
            });
            
            isGalleryLoading = false;
        })
        .catch(err => {
            console.error("Firebase load error:", err);
            preview.innerHTML = `<p style='opacity:0.7;'>${translate('galleryLoadFailed')}</p>`;
            isGalleryLoading = false;
        });
}

async function handleConversions(files) {
    if (!files || files.length === 0) {
        showCustomAlert(translate('alertNoFile'));
        return;
    }

    const convertBtn = document.getElementById("convertButton");
    const loadingIndicator = document.getElementById("converterLoading");
    const loadingText = loadingIndicator.querySelector('p');
    const originalLoadingText = translate('converterConverting');

    convertBtn.disabled = true;
    loadingIndicator.classList.remove('hidden');

    const validFiles = Array.from(files).filter(file => {
        const isImage = file.type.startsWith('image/');
        const isExFile = file.name.toLowerCase().endsWith('.ex');
        return isImage || isExFile;
    });

    const totalFiles = validFiles.length;
    let processedCount = 0;

    try {
        for (const file of validFiles) {
            processedCount++;
            loadingText.textContent = `${originalLoadingText} (${processedCount}/${totalFiles})`;
            await convertToEX(file);
        }
    } catch (error) {
        console.error("Çevirmə zamanı xəta:", error);
        showCustomAlert(error.message || "Bir fayl çevrilərkən xəta baş verdi.");
    } finally {
        convertBtn.disabled = false;
        loadingIndicator.classList.add('hidden');
        loadingText.textContent = originalLoadingText;
    }
}

function triggerConversion() {
    handleConversions(document.getElementById("pngInput").files);
}

function convertToEX(file) {
    return new Promise((resolve, reject) => {
        
        const addToGallery = document.getElementById("converterAddToGallery").checked;
        const formatSelect = document.getElementById("outputFormatSelect");
        const qualitySlider = document.getElementById("qualitySlider");
        
        // YENİ: Bütün Editor dəyərlərini alırıq
        const filterVal = document.getElementById('editorFilter').value;
        const watermarkText = document.getElementById('editorWatermark').value;
        const watermarkColor = document.getElementById('editorColor').value;
        const watermarkSizeInput = document.getElementById('editorFontSize').value;
        const watermarkFont = document.getElementById('editorFontFamily').value;
        
        const newWidth = parseInt(document.getElementById('converterWidth').value);
        const newHeight = parseInt(document.getElementById('converterHeight').value);
        const preserveAspect = document.getElementById('converterPreserveAspect').checked;

        const selectedMimeType = formatSelect.value;
        const quality = parseFloat(qualitySlider.value);
        
        let fileExtension;
        if (selectedMimeType === 'image/webp') fileExtension = '.ex';
        else if (selectedMimeType === 'image/jpeg') fileExtension = '.jpg';
        else if (selectedMimeType === 'image/png') fileExtension = '.png';

        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onerror = () => reject(new Error(`Fayl oxunmadı: ${file.name}.`));
        reader.onload = (e) => {
            
            const img = new Image();
            img.src = e.target.result;
            img.onerror = () => reject(new Error(`Şəkil yüklənmədi: ${file.name}.`));
            img.onload = () => {
                
                try {
                    const canvas = document.getElementById("hiddenCanvas");
                    
                    // Ölçüləri hesabla
                    let finalWidth = img.width;
                    let finalHeight = img.height;
                    const aspect = img.width / img.height;

                    if (newWidth && newHeight && !preserveAspect) {
                        finalWidth = newWidth;
                        finalHeight = newHeight;
                    } else if (newWidth && !newHeight) {
                        finalWidth = newWidth;
                        finalHeight = preserveAspect ? (newWidth / aspect) : img.height;
                    } else if (!newWidth && newHeight) {
                        finalHeight = newHeight;
                        finalWidth = preserveAspect ? (newHeight * aspect) : img.width;
                    } else if (newWidth && newHeight && preserveAspect) {
                        if ((newWidth / aspect) <= newHeight) {
                            finalWidth = newWidth;
                            finalHeight = newWidth / aspect;
                        } else {
                            finalWidth = newHeight * aspect;
                            finalHeight = newHeight;
                        }
                    }
                    
                    canvas.width = Math.round(finalWidth);
                    canvas.height = Math.round(finalHeight);

                    const ctx = canvas.getContext("2d");
                    ctx.clearRect(0, 0, canvas.width, canvas.height);

                    // JPEG üçün ağ fon
                    if (selectedMimeType === 'image/jpeg') {
                        ctx.fillStyle = "#FFFFFF";
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                    }
                    
                    // Filter tətbiqi
                    if (filterVal && filterVal !== 'none') {
                        ctx.filter = filterVal;
                    }
                    
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    
                    // Filteri sıfırla
                    ctx.filter = 'none';

                    // Watermark tətbiqi
                    if (watermarkText && watermarkText.trim() !== "") {
                        // Font ölçüsünü final şəkil ölçüsünə görə hesabla
                        // (Input 1000 üzərindən nisbətdir)
                        const relativeFontSize = (parseInt(watermarkSizeInput) / 1000) * canvas.width;
                        const finalFontSize = Math.max(12, relativeFontSize);

                        ctx.font = `bold ${finalFontSize}px ${watermarkFont}`;
                        ctx.fillStyle = watermarkColor; // İstifadəçinin seçdiyi rəng
                        ctx.textAlign = "right";
                        ctx.textBaseline = "bottom";
                        
                        // Kölgə
                        ctx.shadowColor = "rgba(0,0,0,0.7)";
                        ctx.shadowBlur = 4;
                        ctx.shadowOffsetX = 2;
                        ctx.shadowOffsetY = 2;

                        const padding = canvas.width * 0.03;
                        ctx.fillText(watermarkText, canvas.width - padding, canvas.height - padding);
                        ctx.shadowColor = "transparent";
                    }

                    // PNG Şəffaflıq Fix
                    if (selectedMimeType !== 'image/jpeg') {
                        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                        const data = imageData.data;
                        for (let i = 0; i < data.length; i += 4) {
                            if (data[i + 3] < 50) data[i + 3] = 0;
                        }
                        ctx.putImageData(imageData, 0, 0);
                    }

                    const qualityToUse = (selectedMimeType === 'image/png') ? undefined : quality;

                    canvas.toBlob(blob => {
                        const oldName = file.name;
                        const dotIndex = oldName.lastIndexOf('.');
                        const baseName = (dotIndex === -1) ? oldName : oldName.substring(0, dotIndex);
                        const newName = baseName + fileExtension;

                        const link = document.createElement("a");
                        link.href = URL.createObjectURL(blob);
                        link.download = newName;
                        link.click();

                        if (addToGallery) {
                            const convertedFile = new File([blob], newName, { type: blob.type });
                            handleGalleryUpload(blob, convertedFile);
                        }
                        
                        showComparison(file, blob, e.target.result);

                        // Reset UI
                        // document.getElementById('converterWidth').value = ''; // İstəsən saxla
                        
                        resolve(true);

                    }, selectedMimeType, qualityToUse);
                
                } catch (canvasError) {
                    reject(new Error(`Canvas xətası: ${file.name}: ${canvasError.message}`));
                }
            };
        };
    });
}

// ▼▼▼ ÇOXLU SEÇİM (MULTI-SELECT) FUNKSİYALARI ▼▼▼

function toggleSelectionMode() {
    isSelectionMode = !isSelectionMode;
    const body = document.body;
    const selectBtn = document.getElementById('gallerySelectBtn');
    const galleryItems = document.querySelectorAll('.gallery-item');
    const loadMoreBtn = document.getElementById('loadMoreGalleryBtn');

    if (isSelectionMode) {
        body.classList.add('selection-mode');
        selectBtn.textContent = translate('galleryCancel');
        
        if (loadMoreBtn) {
            loadMoreBtn.disabled = true;
            loadMoreBtn.style.opacity = '0.5';
        }

    } else {
        body.classList.remove('selection-mode');
        selectBtn.textContent = translate('gallerySelect');
        
        if (loadMoreBtn) {
            loadMoreBtn.disabled = false;
            loadMoreBtn.style.opacity = '1';
        }
        
        galleryItems.forEach(item => item.classList.remove('selected'));
        selectedItems.clear();
    }
}


function toggleItemSelection(itemElement, itemKey) {
    if (selectedItems.has(itemKey)) {
        selectedItems.delete(itemKey);
        itemElement.classList.remove('selected');
    } else {
        selectedItems.add(itemKey);
        itemElement.classList.add('selected');
    }
}

// === DƏYİŞDİRİLDİ (multi-delete logic düzəldildi) ===
async function deleteSelectedItems() {
    const count = selectedItems.size;
    if (count === 0) return;

    const confirmation = await showAsyncConfirm({
        title: `${count} ${translate('confirmDeleteImage').substring(3)}`, // "Bu şəkli sil..." -> "3 şəkli sil..."
        message: '',
        confirmText: translate('confirmDelete'),
        cancelText: translate('confirmCancel'),
        isDanger: true
    });

    if (!confirmation) return;

    const user = auth.currentUser;
    const galleryPreview = document.getElementById('galleryPreview');
    
    const deleteOperations = []; 

    selectedItems.forEach(key => {
        const itemElement = galleryPreview.querySelector(`[data-key="${key}"]`);
        if (!itemElement) return;

        const { url, dbKey } = itemElement.dataset;
        let deletePromise;

        if (user && dbKey && dbKey !== 'null' && dbKey !== '') {
            // Path A: Logged-in user, DB item
            deletePromise = database.ref(`user_galleries/${user.uid}/${dbKey}`).remove();
        
        } else if (!user) {
            // Path B: Guest user, Local item
            deletePromise = new Promise((resolve, reject) => {
                try {
                    let gallery = JSON.parse(localStorage.getItem('exgallery_local')) || [];
                    gallery = gallery.filter(item => item.url !== url);
                    localStorage.setItem('exgallery_local', JSON.stringify(gallery));
                    resolve();
                } catch (e) {
                    reject(e);
                }
            });

        } else {
            // Path C: Logged-in user, but no dbKey (legacy or error)
            deletePromise = new Promise((resolve, reject) => {
                let deleted = false;
                const localKey = 'exgallery_local';
                try {
                    let gallery = JSON.parse(localStorage.getItem(localKey)) || [];
                    const initialLength = gallery.length;
                    gallery = gallery.filter(item => item.url !== url);
                    if (gallery.length < initialLength) {
                        localStorage.setItem(localKey, JSON.stringify(gallery));
                        deleted = true;
                    }
                } catch (e) { /* ignore */ }

                if (!deleted && user) {
                    const legacyKey = `exgallery_${user.uid}`;
                    try {
                        let gallery = JSON.parse(localStorage.getItem(legacyKey)) || [];
                        const initialLength = gallery.length;
                        gallery = gallery.filter(imageUrl => imageUrl !== url);
                        if (gallery.length < initialLength) {
                            localStorage.setItem(legacyKey, JSON.stringify(gallery));
                            deleted = true;
                        }
                    } catch (e) { /* ignore */ }
                }
                
                if (deleted) {
                    resolve();
                } else {
                    reject(new Error('Item not found in any local storage.'));
                }
            });
        }
        
        deleteOperations.push({ promise: deletePromise, element: itemElement, url: url });
    });

    const results = await Promise.allSettled(deleteOperations.map(op => op.promise));

    let successCount = 0;
    let failCount = 0;

    results.forEach((result, index) => {
        const op = deleteOperations[index];
        if (result.status === 'fulfilled') {
            op.element.remove();
            displayedGalleryUrls.delete(op.url);
            successCount++;
        } else {
            console.error(`Failed to delete item ${op.url}:`, result.reason);
            failCount++;
        }
    });

    if (failCount > 0) {
        showCustomAlert(`${successCount} ${translate('alertDeleteSuccess')}. ${failCount} ${translate('alertDeleteDBFailed')}.`);
    } else {
        showCustomAlert(translate('alertDeleteSuccess'));
    }

    toggleSelectionMode();
}


// ---------- RƏY (FEEDBACK) FUNKSİYALARI ----------

function submitFeedback() {
  const user = auth.currentUser;
  if (!user) {
    showCustomAlert(translate('alertFeedbackLogin'));
    return;
  }

  const feedbackText = document.getElementById("feedbackText").value.trim();
  if (feedbackText.length < 10) {
    showCustomAlert(translate('alertFeedbackLength'));
    return;
  }

  const payload = {
    text: feedbackText,
    userName: user.displayName || "Anonymous",
    userPhoto: user.photoURL || null, 
    userId: user.uid,
    timestamp: new Date().toISOString()
  };

  const newRef = database.ref('feedbacks').push();
  newRef.set(payload)
    .then(() => {
      showCustomAlert(translate('alertFeedbackSuccess'));
      document.getElementById("feedbackText").value = "";
      loadFeedback(true);
    })
    .catch((error) => {
      console.error("Failed to submit feedback:", error);
      showCustomAlert(translate('alertFeedbackFailed'));
    });
}

function changeFeedbackSort() {
    const sortSelect = document.getElementById('feedbackSort');
    currentFeedbackSort = sortSelect.value;
    loadFeedback(true);
}

function sortFeedbackArray(feedbackArray) {
    return feedbackArray.sort((a, b) => {
        const aLikes = a.likeCount || 0;
        const bLikes = b.likeCount || 0;
        const aTime = new Date(a.timestamp || 0).getTime();
        const bTime = new Date(b.timestamp || 0).getTime();
        
        switch (currentFeedbackSort) {
            case 'newest':
                return bTime - aTime;
            case 'oldest':
                return aTime - bTime;
            case 'mostLiked':
                return bLikes - aLikes;
            case 'leastLiked':
                return aLikes - bLikes;
            default:
                return bTime - aTime;
        }
    });
}

function likeFeedback(feedbackId) {
    const user = auth.currentUser;
    if (!user) {
        showCustomAlert(translate('alertFeedbackLogin'));
        return;
    }

    const likeRef = database.ref(`feedbacks/${feedbackId}/likes/${user.uid}`);
    const countRef = database.ref(`feedbacks/${feedbackId}/likeCount`);
    const likeButton = document.getElementById(`like-btn-${feedbackId}`);
    const heartIcon = likeButton.querySelector('.heart-icon');
    const likeCountSpan = document.getElementById(`like-count-${feedbackId}`);

    database.ref(`feedbacks/${feedbackId}/likes/${user.uid}`).once('value', snapshot => {
        if (snapshot.exists()) {
            likeRef.remove();
            countRef.transaction(currentCount => (currentCount || 1) - 1).then(result => {
                if (result.committed) {
                    const newCount = result.snapshot.val();
                    likeCountSpan.textContent = newCount;
                    heartIcon.textContent = '🤍';
                    likeButton.classList.remove('liked');
                    likeButton.title = translate('feedbackLike');
                }
            });
        } else {
            likeRef.set(true);
            countRef.transaction(currentCount => (currentCount || 0) + 1).then(result => {
                if (result.committed) {
                    const newCount = result.snapshot.val();
                    likeCountSpan.textContent = newCount;
                    heartIcon.textContent = '❤️';
                    likeButton.classList.add('liked');
                    likeButton.title = translate('feedbackUnlike');
                }
            });
        }
    });
}

function toggleReplyForm(feedbackId) {
    let replyForm = document.getElementById(`reply-form-${feedbackId}`);
    if (replyForm) {
        replyForm.remove();
    } else {
        const parentItem = document.getElementById(`feedback-${feedbackId}`);
        const repliesContainer = document.getElementById(`replies-for-${feedbackId}`);
        
        replyForm = document.createElement('form');
        replyForm.className = 'feedback-reply-form';
        replyForm.id = `reply-form-${feedbackId}`;
        replyForm.innerHTML = `
            <textarea placeholder="${translate('feedbackPlaceholder')}" maxlength="500"></textarea>
            <button type="submit">${translate('feedbackSendReply')}</button>
        `;
        replyForm.onsubmit = (e) => {
            e.preventDefault();
            submitReply(feedbackId, replyForm.querySelector('textarea').value);
            return false;
        };
        
        if (repliesContainer) {
            parentItem.insertBefore(replyForm, repliesContainer);
        } else {
            parentItem.appendChild(replyForm);
        }
        
        replyForm.querySelector('textarea').focus();
    }
}

function submitReply(parentFeedbackId, text) {
    const user = auth.currentUser;
    if (!user) {
        showCustomAlert(translate('alertFeedbackLogin'));
        return;
    }
    text = text.trim();
    if (text.length < 5) {
        showCustomAlert(translate('alertFeedbackLength'));
        return;
    }

    const replyPayload = {
        text: text,
        userName: user.displayName || "Anonymous",
        userPhoto: user.photoURL || null,
        userId: user.uid,
        timestamp: new Date().toISOString()
    };

    const newReplyRef = database.ref(`feedbacks/${parentFeedbackId}/replies`).push();
    newReplyRef.set(replyPayload)
        .then(() => {
            document.getElementById(`reply-form-${parentFeedbackId}`).remove();
            
            const repliesContainer = document.getElementById(`replies-for-${parentFeedbackId}`);
            if (repliesContainer) {
                repliesContainer.dataset.loaded = 'false'; 
                const toggleBtn = document.querySelector(`#feedback-${parentFeedbackId} .feedback-toggle-replies-btn`);
                if (toggleBtn) {
                    const currentReplies = Object.keys(repliesContainer.dataset.replies || {}).length + 1;
                    toggleBtn.textContent = `${translate('feedbackViewReplies')} (${currentReplies})`;
                }
            }
            
            showCustomAlert(translate('alertFeedbackSuccess'));
        })
        .catch((error) => {
            showCustomAlert(translate('alertFeedbackFailed') + error.message);
        });
}

function createFeedbackItem(fb, isAdmin, currentUserId) {
    const item = document.createElement("div");
    item.className = "feedback-item";
    item.id = `feedback-${fb.__fbKey}`;

    const header = document.createElement("div");
    header.className = "feedback-header";
    const avatar = document.createElement("img");
    avatar.className = "feedback-avatar";
    avatar.src = fb.userPhoto || 'default.png';
    avatar.alt = "Avatar";
    const userNameSpan = document.createElement("span");
    userNameSpan.className = "feedback-username";
    userNameSpan.textContent = fb.userName || translate('profileNameAnonymous');
    if (fb.userId) {
        userNameSpan.onclick = () => showUserProfile(fb.userId, fb.userName);
        avatar.onclick = () => showUserProfile(fb.userId, fb.userName);
    }
    header.appendChild(avatar);
    header.appendChild(userNameSpan);

    const text = document.createElement("p");
    text.textContent = fb.text || fb.message || '';

    const meta = document.createElement("div");
    meta.className = "feedback-meta";
    let displayTime = fb.timestamp || fb.time || '';
    if (displayTime.includes('T')) {
        displayTime = displayTime.split('T')[0] + ' ' + displayTime.split('T')[1].substring(0, 5);
    }
    meta.textContent = displayTime;
    
    const actions = document.createElement("div");
    actions.className = "feedback-actions";

    const likeCount = fb.likeCount || 0;
    const userHasLiked = fb.likes && currentUserId && fb.likes[currentUserId];
    
    const likeBtn = document.createElement("button");
    likeBtn.className = `like-btn ${userHasLiked ? 'liked' : ''}`;
    likeBtn.id = `like-btn-${fb.__fbKey}`;
    likeBtn.title = userHasLiked ? translate('feedbackUnlike') : translate('feedbackLike');
    
    const heartIcon = document.createElement("span");
    heartIcon.className = "heart-icon";
    heartIcon.textContent = userHasLiked ? '❤️' : '🤍';
    
    const likeCountSpan = document.createElement("span");
    likeCountSpan.className = "like-count";
    likeCountSpan.id = `like-count-${fb.__fbKey}`;
    likeCountSpan.textContent = likeCount;

    likeBtn.appendChild(heartIcon);
    likeBtn.appendChild(likeCountSpan);
    likeBtn.onclick = () => likeFeedback(fb.__fbKey);
    
    const replyBtn = document.createElement("button");
    replyBtn.className = "feedback-action-btn";
    replyBtn.textContent = translate('feedbackReplyButton'); 
    replyBtn.onclick = () => toggleReplyForm(fb.__fbKey);

    actions.appendChild(likeBtn);
    actions.appendChild(replyBtn);

    if (fb.replies && Object.keys(fb.replies).length > 0) {
        const replyCount = Object.keys(fb.replies).length;
        const toggleRepliesBtn = document.createElement("button");
        toggleRepliesBtn.className = "feedback-toggle-replies-btn";
        toggleRepliesBtn.textContent = `${translate('feedbackViewReplies')} (${replyCount})`;
        toggleRepliesBtn.onclick = () => toggleRepliesDisplay(fb.__fbKey, toggleRepliesBtn);
        actions.appendChild(toggleRepliesBtn);
    }

    item.appendChild(header);
    item.appendChild(text);
    item.appendChild(meta);
    item.appendChild(actions);

    const repliesContainer = document.createElement("div");
    repliesContainer.className = "feedback-replies-container hidden";
    repliesContainer.id = `replies-for-${fb.__fbKey}`;
    
    item.appendChild(repliesContainer);

    if (isAdmin && fb.__fbKey) {
        const delBtn = document.createElement("button");
        delBtn.textContent = "🗑️";
        delBtn.className = "feedback-delete-btn";
        delBtn.onclick = () => {
            if (!confirm(translate('alertConfirmDelete'))) return;
            database.ref('feedbacks/' + fb.__fbKey).remove()
                .then(() => { item.remove(); })
                .catch(e => { showCustomAlert(translate('alertDeleteError') + e.message); });
        };
        item.appendChild(delBtn);
    }

    return item;
}

function toggleRepliesDisplay(feedbackId, button) {
    const repliesContainer = document.getElementById(`replies-for-${feedbackId}`);
    const isHidden = repliesContainer.classList.contains('hidden');
    
    let replyCount = 0;
    if (repliesContainer.dataset.replies) {
       replyCount = Object.keys(JSON.parse(repliesContainer.dataset.replies)).length;
    } else {
       const countMatch = button.textContent.match(/\((\d+)\)/);
       replyCount = countMatch ? parseInt(countMatch[1]) : 0;
    }

    if (isHidden) {
        loadReplies(feedbackId, repliesContainer);
        button.textContent = `${translate('feedbackHideReplies')} (${replyCount})`;
    } else {
        repliesContainer.classList.add('hidden');
        button.textContent = `${translate('feedbackViewReplies')} (${replyCount})`;
    }
}

function loadReplies(feedbackId, repliesContainer) {
    if (repliesContainer.dataset.loaded === 'true') {
        repliesContainer.classList.remove('hidden');
        return;
    }

    database.ref(`feedbacks/${feedbackId}/replies`).once('value')
        .then(snapshot => {
            const replies = snapshot.val();
            if (replies) {
                const repliesArray = Object.values(replies).sort((a, b) => {
                    const ta = Date.parse(a.timestamp || a.time || '') || 0;
                    const tb = Date.parse(b.timestamp || b.time || '') || 0;
                    return ta - tb;
                });
                
                repliesContainer.innerHTML = '';
                
                repliesArray.forEach(reply => {
                    const replyItem = document.createElement("div");
                    replyItem.className = "feedback-reply-item";
                    
                    let replyTime = reply.timestamp || '';
                    if (replyTime.includes('T')) {
                        replyTime = replyTime.split('T')[0] + ' ' + replyTime.split('T')[1].substring(0, 5);
                    }

                    replyItem.innerHTML = `
                        <img src="${reply.userPhoto || 'default.png'}" class="feedback-avatar small" alt="Avatar">
                        <div class="reply-content">
                            <span class="feedback-username" onclick="showUserProfile('${reply.userId || ''}', '${reply.userName || ''}')">${reply.userName || translate('profileNameAnonymous')}</span>
                            <p>${reply.text.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
                            <div class="feedback-meta" style="text-align:left; margin-top: 5px;">${replyTime}</div>
                        </div>
                    `;
                    repliesContainer.appendChild(replyItem);
                });
                
                repliesContainer.dataset.replies = JSON.stringify(replies);
                repliesContainer.dataset.loaded = 'true';
            }
            repliesContainer.classList.remove('hidden');
        })
        .catch(error => {
            console.error("Error loading replies:", error);
            repliesContainer.innerHTML = `<p style="color: var(--text-secondary); padding: 10px;">${translate('feedbackLoadFailed')}</p>`;
            repliesContainer.classList.remove('hidden');
        });
}

function loadFeedback(forceReload = false) {
    const container = document.getElementById("feedbackContainer");
    const loadMoreBtn = document.getElementById("loadMoreFeedbackBtn");
    const currentUser = auth.currentUser;

    if (!loadMoreBtn) {
        console.warn("loadMoreFeedbackBtn element not found");
        return;
    }

    if (forceReload) {
        container.innerHTML = "";
        lastFeedbackTimestamp = null;
        lastFeedbackKey = null;
        isFeedbackLoading = false;
    }

    if (isFeedbackLoading) return;
    isFeedbackLoading = true;
    loadMoreBtn.disabled = true;

    if (!lastFeedbackKey) {
        container.innerHTML = `<p>${translate('feedbackLoading')}</p>`;
    }

    const getAdminStatus = (callback) => {
        if (!currentUser) { callback(false); return; }
        database.ref('roles/' + currentUser.uid + '/isAdmin').once('value')
            .then(snapshot => callback(snapshot.val() === true))
            .catch(err => {
                console.warn("Could not check admin status:", err);
                callback(false);
            });
    };

    let feedbackRef = database.ref('feedbacks').orderByChild('timestamp');

    if (lastFeedbackTimestamp) {
        feedbackRef = feedbackRef.endAt(lastFeedbackTimestamp, lastFeedbackKey).limitToLast(FEEDBACK_PAGE_SIZE + 1);
    } else {
        feedbackRef = feedbackRef.limitToLast(FEEDBACK_PAGE_SIZE + 1);
    }

    feedbackRef.once('value')
        .then(snapshot => {
            if (!lastFeedbackKey) {
                container.innerHTML = "";
            }

            const val = snapshot.val();
            if (!val && !lastFeedbackKey) {
                container.innerHTML = `<p>${translate('feedbackNone')}</p>`;
                isFeedbackLoading = false;
                loadMoreBtn.classList.add('hidden');
                return;
            }

            const feedbackArray = [];
            snapshot.forEach(childSnapshot => {
                let fb = childSnapshot.val();
                fb.__fbKey = childSnapshot.key;
                fb.likeCount = (fb.likes ? Object.keys(fb.likes).length : 0);
                feedbackArray.push(fb);
            });

            const sortedFeedback = sortFeedbackArray(feedbackArray);

            let hasMore = sortedFeedback.length > FEEDBACK_PAGE_SIZE;
            if (lastFeedbackTimestamp) {
                sortedFeedback.shift();
            }
            if (hasMore) {
                sortedFeedback.pop();
            }
            
            if (sortedFeedback.length === 0 && !lastFeedbackKey) {
                container.innerHTML = `<p>${translate('feedbackNone')}</p>`;
            }

            if (sortedFeedback.length > 0) {
                const lastItem = sortedFeedback[sortedFeedback.length - 1];
                lastFeedbackTimestamp = lastItem.timestamp;
                lastFeedbackKey = lastItem.__fbKey;
            }

            getAdminStatus(isAdmin => {
                sortedFeedback.forEach(fb => {
                    const item = createFeedbackItem(fb, isAdmin, currentUser ? currentUser.uid : null);
                    if (item) {
                        container.appendChild(item);
                    }
                });
            });

            if (hasMore) {
                loadMoreBtn.classList.remove('hidden');
                loadMoreBtn.disabled = false;
            } else {
                loadMoreBtn.classList.add('hidden');
            }
            isFeedbackLoading = false;

        })
        .catch(err => {
            console.error("Load feedback error:", err);
            container.innerHTML = `<p>${translate('feedbackLoadFailed')}</p>`;
            isFeedbackLoading = false;
        });
}

// ---------- PROFİL FUNKSİYALARI ----------

function loadProfileData(currentUser) {
  const user = currentUser || auth.currentUser;
  if (!user) {
    clearProfileData();
    return;
  }

  const displayNameInput = document.getElementById("profileDisplayNameInput");
  const bioInput = document.getElementById("profileBioInput");
  const picPreview = document.getElementById("profilePicPreview");
  
  displayNameInput.value = user.displayName || "";
  picPreview.src = user.photoURL || "default.png";
  updateDynamicText();
  
  database.ref('user_profiles/' + user.uid + '/bio').once('value')
    .then(snapshot => {
      bioInput.value = snapshot.val() || "";
    })
    .catch(err => {
      console.error("Error loading bio:", err);
    });
}

function clearProfileData() {
    document.getElementById("profileDisplayNameInput").value = "";
    document.getElementById("profileBioInput").value = "";
    document.getElementById("profilePicPreview").src = "default.png";
    document.getElementById("profilePicInput").value = null;
    updateDynamicText();
}

function closeUserProfileModal() {
  document.getElementById('userProfileModal').classList.add('hidden');
}

async function showUserProfile(userId, userName) {
  if (!userId) return;

  const modal = document.getElementById('userProfileModal');
  const modalBox = modal.querySelector('.profile-modal-box');
  
  modalBox.innerHTML = `<p>${translate('feedbackLoading')}</p>`;
  modal.classList.remove('hidden');

  try {
    const snapshot = await database.ref('user_profiles/' + userId).once('value');
    const profileData = snapshot.val() || {};
    
    const finalBio = profileData.bio || translate('profileBioNone');
    const finalPhotoURL = profileData.photoURL || 'default.png';
    const finalName = userName || translate('profileNameAnonymous');

    modalBox.innerHTML = ''; 
    
    const img = document.createElement('img');
    img.src = finalPhotoURL;
    img.alt = `${finalName}'s Profile Picture`;

    const h3 = document.createElement('h3');
    h3.textContent = finalName;

    const p = document.createElement('p');
    p.textContent = finalBio;

    modalBox.appendChild(img);
    modalBox.appendChild(h3);
    modalBox.appendChild(p);

  } catch (error) {
    console.error("Error fetching user profile:", error);
    modalBox.innerHTML = `<p>${translate('feedbackLoadFailed')}</p>`;
  }
}

async function saveProfile() {
  const user = auth.currentUser;
  if (!user) {
    showCustomAlert(translate('alertProfileLogin'));
    return;
  }
  
  const saveButton = document.getElementById("saveProfileButton");
  saveButton.disabled = true;
  saveButton.textContent = translate('profileSaving');

  const newName = document.getElementById("profileDisplayNameInput").value.trim();
  const newBio = document.getElementById("profileBioInput").value.trim();
  const file = document.getElementById("profilePicInput").files[0];
  
  const updatePromises = [];
  
  try {
    if (newName && newName !== user.displayName) {
      updatePromises.push(
        user.updateProfile({ displayName: newName })
          .then(() => {
            updateDynamicText();
          })
      );
    }
    
    updatePromises.push(
      database.ref('user_profiles/' + user.uid + '/bio').set(newBio)
    );
    
    if (file) {
      const uploadPromise = new Promise((resolve, reject) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", "exstudio"); 
        formData.append("folder", `exstudio_profiles/${user.uid}`);
        formData.append("public_id", `profile_${user.uid}_${Date.now()}`);

        fetch("https://api.cloudinary.com/v1_1/dtimuphza/image/upload", {
          method: "POST",
          body: formData
        })
        .then(res => res.json())
        .then(data => {
          const url = data && (data.secure_url || data.url);
          if (url) {
            resolve(
              user.updateProfile({ photoURL: url }).then(() => {
                document.getElementById("profileAvatar").src = url;
                return database.ref('user_profiles/' + user.uid + '/photoURL').set(url);
              })
            );
          } else {
            console.error('Cloudinary response invalid:', data);
            reject(new Error(translate('alertUploadFailed')));
          }
        })
        .catch(err => {
          console.error('Cloudinary upload error:', err);
          reject(err);
        });
      });
      updatePromises.push(uploadPromise);
    }
    
    await Promise.all(updatePromises);
    showCustomAlert(translate('alertProfileSuccess'));
    
  } catch (error) {
    console.error("Error saving profile:", error);
    showCustomAlert(translate('alertProfileFailed') + error.message);
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = translate('profileSaveButton');
    document.getElementById("profilePicInput").value = null;
  }
}

// ---------- XÜSUSİ ALERT VƏ QORUMA FUNKSİYALARI ----------

let _customAlertCallback = null;

function showCustomAlert(message, title, callback) {
    const modal = document.getElementById('customAlertModal');
    const titleEl = document.getElementById('customAlertTitle');
    const messageEl = document.getElementById('customAlertMessage');
    
    if (!modal || !titleEl || !messageEl) {
        console.error("Custom alert elements not found. Falling back to default alert.");
        alert(message);
        if (callback) callback();
        return;
    }

    titleEl.textContent = title || translate('alertTitleDefault');
    messageEl.textContent = message;
    
    _customAlertCallback = callback || null;

    modal.classList.remove('hidden');
    document.getElementById('customAlertCloseBtn').focus();
}

function closeCustomAlert(event) {
    if (event && event.target.id !== 'customAlertModal' && event.target.id !== 'customAlertCloseBtn') {
        return; 
    }

    const modal = document.getElementById('customAlertModal');
    if (modal) {
        modal.classList.add('hidden');
    }

    if (typeof _customAlertCallback === 'function') {
        _customAlertCallback();
        _customAlertCallback = null;
    }
}

// ▼▼▼ ASİNXRON MODAL FUNKSİYALARI ▼▼▼

let _asyncModalResolver = null;

function closeAsyncModal(result) {
    const modal = document.getElementById('asyncModal');
    if (!modal) return;
    
    modal.classList.add('hidden');
    
    if (_asyncModalResolver) {
        if (result === true) {
            const input = document.getElementById('asyncModalInput');
            if (!input.classList.contains('hidden')) {
                _asyncModalResolver(input.value);
            } else {
                _asyncModalResolver(true);
            }
        } else {
            _asyncModalResolver(false);
        }
        _asyncModalResolver = null;
    }
}

function showAsyncConfirm(options) {
    const modal = document.getElementById('asyncModal');
    const titleEl = document.getElementById('asyncModalTitle');
    const msgEl = document.getElementById('asyncModalMessage');
    const inputEl = document.getElementById('asyncModalInput');
    const confirmBtn = document.getElementById('asyncModalConfirm');
    const cancelBtn = document.getElementById('asyncModalCancel');

    titleEl.textContent = options.title || translate('alertTitleDefault');
    msgEl.textContent = options.message || '';
    
    confirmBtn.textContent = options.confirmText || translate('confirmOK');
    cancelBtn.textContent = options.cancelText || translate('confirmCancel');

    inputEl.classList.add('hidden');
    inputEl.value = '';

    if (options.isDanger) {
        confirmBtn.classList.add('danger');
    } else {
        confirmBtn.classList.remove('danger');
    }

    modal.classList.remove('hidden');

    return new Promise((resolve) => {
        _asyncModalResolver = resolve;
    });
}

function showAsyncPrompt(options) {
    const modal = document.getElementById('asyncModal');
    const titleEl = document.getElementById('asyncModalTitle');
    const msgEl = document.getElementById('asyncModalMessage');
    const inputEl = document.getElementById('asyncModalInput');
    const confirmBtn = document.getElementById('asyncModalConfirm');
    const cancelBtn = document.getElementById('asyncModalCancel');

    titleEl.textContent = options.title || translate('alertRenamePrompt');
    msgEl.textContent = options.message || '';
    
    confirmBtn.textContent = options.confirmText || translate('profileSaveButton');
    cancelBtn.textContent = options.cancelText || translate('confirmCancel');

    inputEl.classList.remove('hidden');
    inputEl.value = options.defaultValue || '';
    
    confirmBtn.classList.remove('danger');

    modal.classList.remove('hidden');
    
    setTimeout(() => {
        inputEl.focus();
        inputEl.select();
    }, 100);

    return new Promise((resolve) => {
        _asyncModalResolver = resolve;
    });
}

document.getElementById('customAlertCloseBtn').addEventListener('click', closeCustomAlert);
document.getElementById('propertiesCloseBtn').addEventListener('click', closePropertiesModal);

(function() {
  let devtools = {open: false};
  const threshold = 160;
  setInterval(() => {
    if (window.outerHeight - window.innerHeight > threshold || window.outerWidth - window.innerWidth > threshold) {
      if (!devtools.open) {
        devtools.open = true;
        showCustomAlert(
            translate('alertDevToolsProhibited'), 
            null, 
            () => { window.location.reload(); }
        );
      }
    } else {
      devtools.open = false;
    }
  }, 1000);
})();

document.addEventListener('keydown', (e) => {
  if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key === 'I') || (e.ctrlKey && e.key === 'u') || (e.ctrlKey && e.key === 's')) {
    e.preventDefault();
    showCustomAlert(translate('alertDevToolsSourceProhibited'));
  }
});

document.addEventListener('contextmenu', (e) => {
    if (!document.getElementById('galleryPreview').contains(e.target)) {
        e.preventDefault();
        showCustomAlert(translate('alertRightClickProhibited'));
    }
});

// ---------- DRAG & DROP FUNKSİYASI ----------
function setupDragAndDrop() {
    const converterZone = document.getElementById('converterZone');
    const galleryZone = document.getElementById('galleryZone');

    const onDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.add('drag-over-target');
    };
    const onDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('drag-over-target');
    };

    converterZone.addEventListener('dragover', onDragOver);
    converterZone.addEventListener('dragleave', onDragLeave);
    converterZone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        converterZone.classList.remove('drag-over-target');
        
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            const imageFiles = Array.from(files).filter(f => f.type.startsWith('image/') || f.name.toLowerCase().endsWith('.ex'));
            if (imageFiles.length > 0) {
                handleConversions(imageFiles); 
            }
        }
    });
 
    galleryZone.addEventListener('dragover', onDragOver);
    galleryZone.addEventListener('dragleave', onDragLeave);
    galleryZone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        galleryZone.classList.remove('drag-over-target');
        
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            const imageFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
            if (imageFiles.length > 0) {
                uploadGallery(imageFiles);
            }
        }
    });
}
function downloadSelectedItems() {
    const galleryPreview = document.getElementById('galleryPreview');
    if (!galleryPreview) return;

    let delay = 0;
    selectedItems.forEach(key => {
        const itemElement = galleryPreview.querySelector(`[data-key="${key}"]`);
        if (itemElement && itemElement.dataset.url) {
            setTimeout(() => {
                downloadAsEx(itemElement.dataset.url);
            }, delay);
            delay += 500;
        }
    });
}

function shareSelectedItems() {
    const galleryPreview = document.getElementById('galleryPreview');
    if (!galleryPreview) return;

    const urls = [];
    selectedItems.forEach(key => {
        const itemElement = galleryPreview.querySelector(`[data-key="${key}"]`);
        if (itemElement && itemElement.dataset.url) {
            urls.push(itemElement.dataset.url);
        }
    });

    if (urls.length > 0) {
        const textToCopy = urls.join('\n');
        copyToClipboard(textToCopy);
        
        let message;
        if (currentLang === 'az') {
            message = `${urls.length} şəkil URL-i kopyalandı.`;
        } else if (currentLang === 'en') {
            message = `${urls.length} image URLs copied to clipboard.`;
        } else if (currentLang === 'ru') {
            message = `Скопировано ${urls.length} URL изображений.`;
        } else {
            message = `${urls.length} URLs ${translate('alertUrlCopied')}`;
        }
        showCustomAlert(message);
    }
}

// ---------- MODAL FUNKSİYALARI ----------
function openModal(url) {
    const modal = document.getElementById('imageModal');
    const modalImg = document.getElementById('modalImageSrc');
    
    modalImg.src = url;
    modal.classList.remove('hidden');
}

function closeModal() {
    document.getElementById('imageModal').classList.add('hidden');
}
// === YENİ: BEFORE/AFTER SLIDER LOGIKASI ===
function updateCompareSlider(val) {
    const overlay = document.getElementById('compareResultOverlay');
    const handle = document.getElementById('compareHandle');
    
    // Qatın enini dəyişirik
    overlay.style.width = val + "%";
    // Tutacağın yerini dəyişirik
    handle.style.left = val + "%";
}

function closeCompareModal() {
    document.getElementById('compareModal').classList.add('hidden');
}

function showComparison(originalBlob, resultBlob, originalUrl) {
    const modal = document.getElementById('compareModal');
    const imgOriginal = document.getElementById('compareImgOriginal');
    const imgResult = document.getElementById('compareImgResult');
    const statsText = document.getElementById('compareSavingsText');
    const sizesText = document.getElementById('compareSizesText');
    const range = document.getElementById('compareRange');
    
    // Orijinal şəkli göstər
    imgOriginal.src = originalUrl;
    
    // Nəticəni blob-dan URL yaradaraq göstər
    const resultUrl = URL.createObjectURL(resultBlob);
    imgResult.src = resultUrl;

    // Yaddaş qənaətini hesabla
    const origSize = originalBlob.size;
    const resSize = resultBlob.size;
    const savings = ((origSize - resSize) / origSize * 100).toFixed(1);
    
    // Rəqəmləri formatla (KB/MB)
    const formatSize = (s) => s > 1024*1024 ? (s/1024/1024).toFixed(2) + ' MB' : (s/1024).toFixed(2) + ' KB';
    
    if (savings > 0) {
        statsText.textContent = `🚀 ${savings}% ${translate('compareSaved')}`;
        statsText.style.color = '#00ff00';
    } else {
        statsText.textContent = "Ölçü dəyişmədi və ya artdı.";
        statsText.style.color = 'orange';
    }
    
    sizesText.textContent = `${formatSize(origSize)} ➝ ${formatSize(resSize)}`;

    // Slayderi mərkəzə sıfırla
    range.value = 50;
    updateCompareSlider(50);
    
    modal.classList.remove('hidden');
}
// === YENİ: REDAKTOR VƏ ÖNİZLƏMƏ LOGİKASI ===
let currentEditorImage = null; // Seçilmiş şəkli yaddaşda saxlamaq üçün

// Fayl seçiləndə işə düşür (bunu 'DOMContentLoaded' içindəki 'pngInput' listener-ə bağlayacağıq)
function handleFileSelectForEditor(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = function() {
                currentEditorImage = img;
                document.querySelector('.editor-container').classList.add('active');
                updateEditorPreview(); // İlk görüntünü yarat
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }
}

// Hər input dəyişəndə işə düşür
function updateEditorPreview() {
    if (!currentEditorImage) return;

    const canvas = document.getElementById('editorPreviewCanvas');
    const ctx = canvas.getContext('2d');
    
    // Dəyərləri oxu
    const filterVal = document.getElementById('editorFilter').value;
    const text = document.getElementById('editorWatermark').value;
    const color = document.getElementById('editorColor').value;
    const fontSizeInput = document.getElementById('editorFontSize').value;
    const fontFamily = document.getElementById('editorFontFamily').value;

    // Canvas ölçülərini şəklə uyğunlaşdır (amma çox böyük olmasın, preview üçün)
    // Şəklin aspektini qoru
    const maxWidth = 800; // Preview üçün maksimum en
    const scale = Math.min(1, maxWidth / currentEditorImage.width);
    
    canvas.width = currentEditorImage.width * scale;
    canvas.height = currentEditorImage.height * scale;

    // Filter tətbiq et
    ctx.filter = (filterVal !== 'none') ? filterVal : 'none';
    
    // Şəkli çək
    ctx.drawImage(currentEditorImage, 0, 0, canvas.width, canvas.height);
    
    // Filteri sıfırla (yazıya təsir etməsin)
    ctx.filter = 'none';

    // Watermark çək
    if (text && text.trim() !== "") {
        // Font ölçüsünü canvas ölçüsünə görə nisbi hesabla
        // User input (10-200) bir növ "scale factor" kimi işləsin
        const relativeFontSize = (parseInt(fontSizeInput) / 1000) * canvas.width;
        const finalFontSize = Math.max(10, relativeFontSize); // Minimum 10px

        ctx.font = `bold ${finalFontSize}px ${fontFamily}`;
        ctx.fillStyle = color;
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        
        // Kölgə
        ctx.shadowColor = "rgba(0,0,0,0.7)";
        ctx.shadowBlur = 4;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;

        // Kənar boşluq
        const padding = canvas.width * 0.03;
        ctx.fillText(text, canvas.width - padding, canvas.height - padding);
        
        // Reset shadow
        ctx.shadowColor = "transparent";
    }
}
// ---------- FAQ ACCORDION MANTIQI ----------
function toggleFaq(button) {
    const item = button.parentElement;
    const isActive = item.classList.contains('active');
    
    // Bütün diğer açık FAQ-ları bağla (Opsional: istəmirsənsə bu bloku sil)
    document.querySelectorAll('.faq-item').forEach(el => {
        el.classList.remove('active');
    });

    if (!isActive) {
        item.classList.add('active');
    }
}
// ---------- COOKIE CONSENT LOGIC ----------
document.addEventListener("DOMContentLoaded", () => {
    // Əgər istifadəçi hələ qəbul etməyibsə, baneri göstər
    if (!localStorage.getItem("cookieConsent")) {
        // Bir az gecikmə ilə göstər ki, istifadəçi səhifəni görsün
        setTimeout(() => {
            document.getElementById("cookieBanner").classList.remove("hidden");
        }, 1000);
    }
});

function acceptCookies() {
    localStorage.setItem("cookieConsent", "true");
    document.getElementById("cookieBanner").classList.add("hidden");
}