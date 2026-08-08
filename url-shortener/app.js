// =========================================================
// 🔴 STEP 1: PASTE YOUR FIREBASE CONFIG HERE
// =========================================================
const firebaseConfig = {
  apiKey: "AIzaSyACRJGQQw6yw0BQym_g0PQYSiODyXSnhPU",
  authDomain: "url-shortener-8be69.firebaseapp.com",
  projectId: "url-shortener-8be69",
  storageBucket: "url-shortener-8be69.firebasestorage.app",
  messagingSenderId: "631543033664",
  appId: "1:631543033664:web:0dcbe1e3c27e46bd7654a5"
};

// =========================================================
// INITIALIZE FIREBASE
// =========================================================
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// =========================================================
// DOM ELEMENTS
// =========================================================
const homePage = document.getElementById('homePage');
const redirectPage = document.getElementById('redirectPage');
const redirectStatus = document.getElementById('redirectStatus');

const urlInput = document.getElementById('urlInput');
const btn = document.getElementById('shortenBtn');
const btnText = document.getElementById('btnText');
const btnSpinner = document.getElementById('btnSpinner');
const resultBox = document.getElementById('resultBox');
const shortLink = document.getElementById('shortLink');
const errorMsg = document.getElementById('errorMsg');

// =========================================================
// HELPER: Get the base URL (works locally and in production)
// =========================================================
function getBaseUrl() {
  const origin = window.location.origin;
  // If running on file://, use a default localhost URL (Live Server)
  if (origin === 'file://') {
    console.warn('⚠️ You are testing locally (file://). Use Live Server or deploy to Firebase.');
    return 'http://127.0.0.1:5500'; // Default Live Server port
  }
  return origin;
}

// =========================================================
// HELPER: Generate random 6-character slug
// =========================================================
function generateSlug() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// =========================================================
// SMART LOGIC: Check if we are on a short link (e.g., /abc123)
// =========================================================
async function handleRedirect() {
  const path = window.location.pathname; // e.g., "/abc123" or "/" or "/index.html"
  const fullPath = path.split('/').filter(p => p.length > 0); // Remove empty strings
  const slug = fullPath[0]; // First part after the domain

  // If no slug, show the home page (shortener UI)
  if (!slug || slug === 'index.html' || slug === '') {
    homePage.style.display = 'block';
    redirectPage.style.display = 'none';
    console.log('🏠 Home page loaded.');
    return;
  }

  // We are on a short link! Hide home, show redirect page.
  homePage.style.display = 'none';
  redirectPage.style.display = 'block';
  redirectStatus.innerText = '⏳ Looking up your link...';
  console.log(`🔍 Looking up slug: "${slug}"`);

  try {
    // Check if Firestore is available
    if (!db) {
      redirectStatus.innerText = '❌ Firebase not initialized. Check your config.';
      console.error('❌ Firestore not initialized.');
      return;
    }

    const docRef = db.collection('links').doc(slug);
    const doc = await docRef.get();

    if (!doc.exists) {
      redirectStatus.innerText = '❌ Link not found!';
      console.log(`❌ Slug "${slug}" not found in database.`);
      return;
    }

    const data = doc.data();
    const longUrl = data.longUrl;
    console.log(`✅ Found: ${longUrl}`);

    // Increment click count (fire and forget)
    docRef.update({ clicks: firebase.firestore.FieldValue.increment(1) }).catch(() => {});

    // Redirect the user!
    redirectStatus.innerText = '✅ Found! Redirecting...';
    setTimeout(() => {
      window.location.href = longUrl;
    }, 500);

  } catch (error) {
    redirectStatus.innerText = '❌ Error: ' + error.message;
    console.error('❌ Redirect error:', error);
  }
}

// =========================================================
// SHORTEN FUNCTION (Called from HTML)
// =========================================================
window.shorten = async function() {
  const url = urlInput.value.trim();

  // Validate URL
  if (!url || !url.startsWith('http://') && !url.startsWith('https://')) {
    errorMsg.classList.add('show');
    resultBox.classList.remove('show');
    console.warn('⚠️ Invalid URL:', url);
    return;
  }
  errorMsg.classList.remove('show');

  // Loading state
  btn.disabled = true;
  btnText.innerText = 'Shortening';
  btnSpinner.style.display = 'inline-block';
  console.log('⏳ Shortening:', url);

  try {
    let slug;
    let exists = true;
    let attempts = 0;

    // Keep generating until we find a unique slug
    while (exists && attempts < 15) {
      slug = generateSlug();
      const check = await db.collection('links').doc(slug).get();
      exists = check.exists;
      attempts++;
      console.log(`🔑 Attempt ${attempts}: "${slug}" ${exists ? 'taken' : 'available'}`);
    }

    if (exists) {
      throw new Error('Could not generate a unique slug. Please try again.');
    }

    // Save to Firestore
    await db.collection('links').doc(slug).set({
      longUrl: url,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      clicks: 0
    });
    console.log(`✅ Saved: ${slug} -> ${url}`);

    // Build the short URL using the base URL
    const baseUrl = getBaseUrl();
    const shortUrl = baseUrl + '/' + slug;

    // Display result
    shortLink.href = shortUrl;
    shortLink.innerText = shortUrl;
    resultBox.classList.add('show');

    // Clear input
    urlInput.value = '';
    console.log(`✅ Short link created: ${shortUrl}`);

  } catch (error) {
    errorMsg.innerText = '❌ ' + error.message;
    errorMsg.classList.add('show');
    console.error('❌ Shorten error:', error);
  }

  // Reset button
  btn.disabled = false;
  btnText.innerText = 'Shorten';
  btnSpinner.style.display = 'none';
};

// =========================================================
// COPY TO CLIPBOARD
// =========================================================
window.copyToClipboard = function() {
  const text = shortLink.innerText;
  navigator.clipboard.writeText(text).then(() => {
    const copyBtn = document.querySelector('.copy-btn');
    const originalText = copyBtn.innerText;
    copyBtn.innerText = '✅ Copied!';
    setTimeout(() => { copyBtn.innerText = originalText; }, 2000);
    console.log('📋 Copied:', text);
  }).catch(() => {
    alert('Copy: ' + text);
  });
};

// =========================================================
// ENTER KEY SUPPORT
// =========================================================
if (urlInput) {
  urlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      console.log('⌨️ Enter key pressed');
      window.shorten();
    }
  });
}

// =========================================================
// RUN THE REDIRECT CHECK WHEN PAGE LOADS
// =========================================================
console.log('🚀 App started. Firebase:', firebase.app().name);
console.log('📍 Current URL:', window.location.href);
handleRedirect();