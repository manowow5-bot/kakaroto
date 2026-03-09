// Admin emails
const ADMIN_EMAILS = [
  "admin@x7sebaspanel.com",
  "sebastianarsia@gmail.com",
  "manowow5@gmail.com"
];

// Productos
const PLANS = [
  { id: "1-dia", name: "1 Dia", price: 0.5, duration: "1 Dia" },
  { id: "7-dias", name: "7 Dias", price: 8, duration: "7 Dias" },
  { id: "15-dias", name: "15 Dias", price: 12, duration: "15 Dias" },
  { id: "30-dias", name: "30 Dias", price: 20, duration: "30 Dias", featured: true },
  { id: "permanente", name: "Permanente", price: 35, duration: "Permanente", premium: true },
  { id: "gratis", name: "Gratis", price: 0, duration: "Demo", featured: true }
];

// Variables globales
let currentUser = null;
let isAdmin = false;
let keysCache = {};
let recentPurchaseByPlan = {};
let phoneNoticeShownForUid = null;
let chatUnsubscribe = null;

// Función para esperar a que Firebase esté listo
async function waitForFirebase(timeout = 3000) {
  if (firebaseReady) return;
  
  const startTime = Date.now();
  while (!firebaseReady) {
    if (Date.now() - startTime > timeout) {
      console.warn("⚠️ Timeout esperando Firebase");
      break;
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
}

function isPhoneMissing(profileData) {
  if (!profileData) return true;

  const phoneNumber = String(profileData.phoneNumber || "").trim();
  const fullPhone = String(profileData.fullPhone || "").trim();
  return phoneNumber.length < 7 && fullPhone.length < 7;
}

function notifyPhoneVerificationRequired() {
  alert("⚠️ Verifica tu número de teléfono para mantener tu cuenta actualizada.");
}

async function checkUserPhoneVerification(user) {
  if (!user) return;
  if (phoneNoticeShownForUid === user.uid) return;

  try {
    await waitForFirebase();

    if (!db) {
      return;
    }

    const profileRef = db.collection("userProfiles").doc(user.uid);
    const profileDoc = await profileRef.get();
    const profileData = profileDoc.exists ? profileDoc.data() : null;

    if (isPhoneMissing(profileData)) {
      notifyPhoneVerificationRequired();
      phoneNoticeShownForUid = user.uid;
    }
  } catch (error) {
    console.error("❌ Error validando teléfono del usuario:", error);
  }
}

// ========== AUTENTICACIÓN ==========

const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const adminBtn = document.getElementById("adminBtn");
const canjesBtn = document.getElementById("canjesBtn");
const canjearBtn = document.getElementById("canjearBtn");
const tutorialBtn = document.getElementById("tutorialBtn");
const keysBtn = document.getElementById("keysBtn");
const chatBtn = document.getElementById("chatBtn");
const couponsBtn = document.getElementById("couponsBtn");
const userEmail = document.getElementById("userEmail");
const userBalance = document.getElementById("userBalance");
const purchasedKeysList = document.getElementById("purchasedKeysList");

const loginModal = document.getElementById("loginModal");
const registerModal = document.getElementById("registerModal");
const adminModal = document.getElementById("adminModal");
const canjesModal = document.getElementById("canjesModal");
const canjearModal = document.getElementById("canjearModal");
const keysModal = document.getElementById("keysModal");
const chatModal = document.getElementById("chatModal");
const couponsModal = document.getElementById("couponsModal");

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const adminForm = document.getElementById("adminForm");
const balanceTopupForm = document.getElementById("balanceTopupForm");
const discountForm = document.getElementById("discountForm");
const canjesForm = document.getElementById("canjesForm");
const canjearForm = document.getElementById("canjearForm");
const chatForm = document.getElementById("chatForm");

const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const chatStatus = document.getElementById("chatStatus");

// Modal close buttons
document.querySelectorAll(".modal-close").forEach(btn => {
  btn.addEventListener("click", function() {
    this.closest(".modal").classList.add("hidden");
  });
});

// Switch between login and register
document.getElementById("goToRegister").addEventListener("click", (e) => {
  e.preventDefault();
  loginModal.classList.add("hidden");
  registerModal.classList.remove("hidden");
  document.getElementById("resetPasswordSection").classList.add("hidden");
});

document.getElementById("forgotPasswordLink").addEventListener("click", async (e) => {
  e.preventDefault();
  const resetSection = document.getElementById("resetPasswordSection");
  const loginEmailValue = document.getElementById("loginEmail").value.trim().toLowerCase();
  const resetEmailInput = document.getElementById("resetEmail");

  resetSection.classList.remove("hidden");
  if (loginEmailValue && !resetEmailInput.value) {
    resetEmailInput.value = loginEmailValue;
  }

  showMessage("loginMessage", "ℹ️ Escribe el correo, envía el código y luego pega el código recibido para cambiar tu contraseña", "info");
});

document.getElementById("sendResetCodeBtn").addEventListener("click", async () => {
  const resetEmailValue = document.getElementById("resetEmail").value.trim().toLowerCase();
  const loginEmailValue = document.getElementById("loginEmail").value.trim().toLowerCase();
  const email = resetEmailValue || loginEmailValue;

  if (!resetEmailValue && loginEmailValue) {
    document.getElementById("resetEmail").value = loginEmailValue;
  }

  if (!email) {
    showMessage("loginMessage", "❌ Escribe el correo de la cuenta a recuperar", "error");
    return;
  }

  try {
    await firebase.auth().sendPasswordResetEmail(email);
    showMessage("loginMessage", "✅ Código enviado al correo. Copia el código del enlace (o pega el enlace completo) y restablece tu contraseña. Verifica tu bandeja de spam, ahí también puede llegar tu código", "success");
  } catch (error) {
    let errorMsg = error.message;

    if (error.code === "auth/user-not-found") {
      errorMsg = "❌ Este email no está registrado";
    } else if (error.code === "auth/invalid-email") {
      errorMsg = "❌ Email inválido";
    } else if (error.code === "auth/too-many-requests") {
      errorMsg = "❌ Demasiados intentos. Intenta más tarde";
    } else if (error.code === "auth/unauthorized-domain") {
      errorMsg = "❌ Dominio no autorizado en Firebase. Agrega este dominio en Authentication > Settings > Authorized domains";
    }

    showMessage("loginMessage", errorMsg, "error");
  }
});

document.getElementById("applyResetBtn").addEventListener("click", async () => {
  const rawCodeInput = document.getElementById("resetCode").value.trim();
  const newPassword = document.getElementById("resetNewPassword").value;
  const confirmNewPassword = document.getElementById("resetConfirmPassword").value;

  if (!rawCodeInput) {
    showMessage("loginMessage", "❌ Pega el código que recibiste por correo", "error");
    return;
  }

  if (newPassword.length < 6) {
    showMessage("loginMessage", "❌ La nueva contraseña debe tener al menos 6 caracteres", "error");
    return;
  }

  if (newPassword !== confirmNewPassword) {
    showMessage("loginMessage", "❌ Las contraseñas no coinciden", "error");
    return;
  }

  let resetCode = rawCodeInput;
  if (rawCodeInput.includes("http")) {
    try {
      const parsedUrl = new URL(rawCodeInput);
      const oobCode = parsedUrl.searchParams.get("oobCode");
      if (oobCode) {
        resetCode = oobCode;
      }
    } catch (parseError) {
      // Si no es URL válida, usamos el valor tal cual como código.
    }
  }

  try {
    await firebase.auth().verifyPasswordResetCode(resetCode);
    await firebase.auth().confirmPasswordReset(resetCode, newPassword);
    showMessage("loginMessage", "✅ Contraseña restablecida. Ya puedes iniciar sesión", "success");
    document.getElementById("resetCode").value = "";
    document.getElementById("resetNewPassword").value = "";
    document.getElementById("resetConfirmPassword").value = "";
  } catch (error) {
    let errorMsg = error.message;

    if (error.code === "auth/expired-action-code") {
      errorMsg = "❌ El código expiró. Solicita uno nuevo";
    } else if (error.code === "auth/invalid-action-code") {
      errorMsg = "❌ Código inválido. Revisa y vuelve a intentarlo";
    } else if (error.code === "auth/weak-password") {
      errorMsg = "❌ La nueva contraseña es muy débil";
    }

    showMessage("loginMessage", errorMsg, "error");
  }
});

document.getElementById("goToLogin").addEventListener("click", (e) => {
  e.preventDefault();
  registerModal.classList.add("hidden");
  loginModal.classList.remove("hidden");
  document.getElementById("resetPasswordSection").classList.add("hidden");
});

// Login button
loginBtn.addEventListener("click", () => {
  loginModal.classList.remove("hidden");
  document.getElementById("resetPasswordSection").classList.add("hidden");
});

// Logout button
logoutBtn.addEventListener("click", () => {
  firebase.auth().signOut();
});

// Admin button
adminBtn.addEventListener("click", () => {
  adminModal.classList.remove("hidden");
});

// Tutoriales button
tutorialBtn.addEventListener("click", () => {
  window.open("https://docs.google.com/document/d/1MOv6i3FMKoZhbHTseCXnpIXOlSwz1-6x-K085ijZQrc/edit?usp=sharing", "_blank", "noopener,noreferrer");
});

// Mis keys button
keysBtn.addEventListener("click", async () => {
  keysModal.classList.remove("hidden");
  await loadPurchasedKeys();
});

// Chat global button
chatBtn.addEventListener("click", () => {
  if (!currentUser) {
    showMessage("loginMessage", "❌ Debes iniciar sesión para usar el chat", "error");
    loginModal.classList.remove("hidden");
    return;
  }

  chatModal.classList.remove("hidden");
  if (chatInput) {
    chatInput.focus();
  }
});

// Códigos button
canjesBtn.addEventListener("click", () => {
  canjesModal.classList.remove("hidden");
  loadCanjesCodes();
});

// Cupones button
couponsBtn.addEventListener("click", () => {
  couponsModal.classList.remove("hidden");
});

// Canjear button
canjearBtn.addEventListener("click", () => {
  canjearModal.classList.remove("hidden");
  loadUserBalance();
  loadRedeemedCodesHistory();
});

// Login form
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value;
  const password = document.getElementById("loginPassword").value;
  
  try {
    await firebase.auth().signInWithEmailAndPassword(email, password);
    loginModal.classList.add("hidden");
    loginForm.reset();
    showMessage("loginMessage", "✅ Login exitoso", "success");
  } catch (error) {
    let errorMsg = error.message;
    
    if (error.code === "auth/user-not-found") {
      errorMsg = "❌ Este email no está registrado. ¿Quieres registrarte?";
    } else if (error.code === "auth/wrong-password") {
      errorMsg = "❌ Contraseña incorrecta";
    } else if (error.code === "auth/invalid-email") {
      errorMsg = "❌ Email inválido";
    } else if (error.code === "auth/too-many-requests") {
      errorMsg = "❌ Demasiados intentos. Intenta más tarde";
    } else if (error.code === "auth/unauthorized-domain") {
      errorMsg = "❌ Dominio no autorizado en Firebase. Agrega este dominio en Authentication > Settings > Authorized domains";
    }
    
    showMessage("loginMessage", errorMsg, "error");
  }
});

// Register form
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("registerEmail").value;
  const countryCode = document.getElementById("registerCountryCode").value;
  const phoneRaw = document.getElementById("registerPhone").value;
  const password = document.getElementById("registerPassword").value;
  const confirm = document.getElementById("registerConfirm").value;
  const phoneDigits = phoneRaw.replace(/\D/g, "");
  const fullPhone = `${countryCode}${phoneDigits}`;

  if (!phoneDigits) {
    showMessage("registerMessage", "❌ El número de teléfono es obligatorio", "error");
    return;
  }

  if (!/^\d{7,15}$/.test(phoneDigits)) {
    showMessage("registerMessage", "❌ Ingresa solo números válidos (7 a 15 dígitos)", "error");
    return;
  }
  
  if (password !== confirm) {
    showMessage("registerMessage", "❌ Las contraseñas no coinciden", "error");
    return;
  }
  
  if (password.length < 6) {
    showMessage("registerMessage", "❌ La contraseña debe tener al menos 6 caracteres", "error");
    return;
  }
  
  try {
    const userCredential = await firebase.auth().createUserWithEmailAndPassword(email, password);

    if (db && userCredential.user) {
      await db.collection("userProfiles").doc(userCredential.user.uid).set({
        uid: userCredential.user.uid,
        email: email.trim().toLowerCase(),
        countryCode: countryCode,
        phoneNumber: phoneDigits,
        fullPhone: fullPhone,
        createdAt: new Date()
      }, { merge: true });
    }

    registerModal.classList.add("hidden");
    registerForm.reset();
    showMessage("registerMessage", "✅ Registro exitoso. ¡Bienvenido!", "success");
    setTimeout(() => {
      loginModal.classList.remove("hidden");
    }, 1500);
  } catch (error) {
    let errorMsg = error.message;
    
    // Mensajes más claros para errores comunes
    if (error.code === "auth/email-already-in-use") {
      errorMsg = "❌ Este email ya está registrado. ¿Quieres iniciar sesión?";
    } else if (error.code === "auth/invalid-email") {
      errorMsg = "❌ Email inválido";
    } else if (error.code === "auth/weak-password") {
      errorMsg = "❌ La contraseña es muy débil";
    } else if (error.code === "auth/operation-not-allowed") {
      errorMsg = "❌ Registro no habilitado en este momento";
    } else if (error.code === "auth/unauthorized-domain") {
      errorMsg = "❌ Dominio no autorizado en Firebase. Agrega este dominio en Authentication > Settings > Authorized domains";
    }
    
    showMessage("registerMessage", errorMsg, "error");
  }
});

// Admin form
adminForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  
  if (!isAdmin) {
    showMessage("adminMessage", "❌ No tienes permisos de admin", "error");
    return;
  }
  
  const plan = document.getElementById("adminPlan").value;
  const keysText = document.getElementById("adminKeys").value;
  
  if (!plan) {
    showMessage("adminMessage", "❌ Selecciona un plan", "error");
    return;
  }
  
  if (!keysText.trim()) {
    showMessage("adminMessage", "❌ Agrega al menos una key", "error");
    return;
  }
  
  const newKeys = keysText.split("\n").filter(k => k.trim());
  
  try {
    showMessage("adminMessage", "⏳ Guardando en la nube...", "info");
    
    await waitForFirebase();
    
    if (!db) {
      throw new Error("Firebase no disponible");
    }
    
    // Obtener keys existentes de Firestore
    const docRef = db.collection("productKeys").doc(plan);
    const docSnap = await docRef.get();
    
    const existingKeys = docSnap.exists ? (docSnap.data().keys || []) : [];
    const allKeys = [...existingKeys, ...newKeys];
    
    // Guardar en Firestore (se sincronizará automáticamente a todos)
    await docRef.set({ 
      keys: allKeys, 
      updatedAt: new Date(),
      addedBy: currentUser.email
    });
    
    keysCache[plan] = allKeys.length;
    renderProducts();
    updateStockInfo();
    
    showMessage("adminMessage", `✅ ${newKeys.length} keys agregadas. Total: ${allKeys.length} ✔️ ONLINE`, "success");
    adminForm.reset();
  } catch (error) {
    console.error("Error:", error);
    showMessage("adminMessage", "❌ Error: " + (error.message || "desconocido"), "error");
  }
});

balanceTopupForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!currentUser || !isAdmin) {
    showMessage("balanceTopupMessage", "❌ Solo administradores pueden agregar saldo", "error");
    return;
  }

  try {
    const emailInput = document.getElementById("topupEmail").value.trim().toLowerCase();
    const amountInput = parseFloat(document.getElementById("topupAmount").value);

    if (!emailInput) {
      throw new Error("Ingresa un email válido");
    }

    if (!Number.isFinite(amountInput) || amountInput <= 0) {
      throw new Error("Monto inválido");
    }

    const amount = Number(amountInput.toFixed(2));
    showMessage("balanceTopupMessage", "⏳ Agregando saldo...", "info");

    await waitForFirebase();

    if (!db) {
      throw new Error("Firebase no disponible");
    }

    const walletSnapshot = await db.collection("userWallets")
      .where("email", "==", emailInput)
      .limit(1)
      .get();

    if (walletSnapshot.empty) {
      throw new Error("No se encontró wallet para ese email");
    }

    const walletRef = walletSnapshot.docs[0].ref;
    const topupRef = db.collection("balanceTopupHistory").doc();

    const result = await db.runTransaction(async (transaction) => {
      const walletDoc = await transaction.get(walletRef);

      if (!walletDoc.exists) {
        throw new Error("Wallet no encontrada");
      }

      const walletData = walletDoc.data() || {};
      const currentBalance = walletData.balance || 0;
      const currentTopups = walletData.topups || 0;
      const createdAt = walletData.createdAt || new Date();
      const newBalance = Number((currentBalance + amount).toFixed(2));
      const now = new Date();

      transaction.set(walletRef, {
        email: walletData.email || emailInput,
        balance: newBalance,
        topups: currentTopups + 1,
        lastTopupAt: now,
        lastTopupBy: currentUser.email,
        createdAt: createdAt
      }, { merge: true });

      transaction.set(topupRef, {
        userEmail: emailInput,
        amount: amount,
        balanceBefore: currentBalance,
        balanceAfter: newBalance,
        adminEmail: currentUser.email,
        walletId: walletRef.id,
        createdAt: now
      });

      return { newBalance };
    });

    showMessage(
      "balanceTopupMessage",
      `✅ Saldo agregado: +$${amount.toFixed(2)} a ${emailInput}. Nuevo saldo: $${result.newBalance.toFixed(2)}`,
      "success"
    );

    if (currentUser.email && currentUser.email.toLowerCase() === emailInput) {
      updateBalanceDisplay(result.newBalance);
    }

    balanceTopupForm.reset();
  } catch (error) {
    console.error("Error agregando saldo:", error);
    showMessage("balanceTopupMessage", "❌ " + (error.message || "Error desconocido"), "error");
  }
});

function generateDiscountCode(length = 8) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `OFF-${result}`;
}

function showDiscountCreatedMessage(couponCode, percent, maxUses) {
  const messageEl = document.getElementById("discountMessage");
  if (!messageEl) return;

  messageEl.className = "message success message-with-copy";
  messageEl.innerHTML = `
    <span>✅ Cupón creado: <strong>${couponCode}</strong> (${percent}% - ${maxUses} usos)</span>
    <button type="button" class="message-copy-btn" data-coupon="${couponCode}">Copiar</button>
  `;

  const copyBtn = messageEl.querySelector(".message-copy-btn");
  if (!copyBtn) return;

  copyBtn.addEventListener("click", async () => {
    const code = copyBtn.dataset.coupon || "";
    if (!code) return;

    try {
      await navigator.clipboard.writeText(code);
      copyBtn.textContent = "✓ Copiado";
      setTimeout(() => {
        copyBtn.textContent = "Copiar";
      }, 1800);
    } catch (error) {
      console.error("No se pudo copiar el cupón:", error);
      alert("❌ No se pudo copiar el cupón");
    }
  });
}

discountForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!currentUser || !isAdmin) {
    showMessage("discountMessage", "❌ Solo administradores pueden generar cupones", "error");
    return;
  }

  try {
    const percent = parseInt(document.getElementById("discountPercent").value, 10);
    const maxUses = parseInt(document.getElementById("discountMaxUses").value, 10);
    const validDays = parseInt(document.getElementById("discountDays").value, 10);

    if (Number.isNaN(percent) || percent < 1 || percent > 90) {
      throw new Error("El descuento debe estar entre 1% y 90%");
    }

    if (Number.isNaN(maxUses) || maxUses < 1) {
      throw new Error("Usos máximos inválidos");
    }

    if (Number.isNaN(validDays) || validDays < 1) {
      throw new Error("Días de validez inválidos");
    }

    await waitForFirebase();

    if (!db) {
      throw new Error("Firebase no disponible");
    }

    const couponCode = generateDiscountCode();
    const expiresAt = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000);

    await db.collection("discountCoupons").doc(couponCode).set({
      code: couponCode,
      percent: percent,
      maxUses: maxUses,
      usedCount: 0,
      status: "active",
      createdAt: new Date(),
      createdBy: currentUser.email,
      expiresAt: expiresAt
    });

    showDiscountCreatedMessage(couponCode, percent, maxUses);
    discountForm.reset();
  } catch (error) {
    console.error("Error generando cupón:", error);
    showMessage("discountMessage", "❌ " + (error.message || "Error desconocido"), "error");
  }
});

// Monitor auth state
firebase.auth().onAuthStateChanged(async (user) => {
  if (user) {
    currentUser = user;
    isAdmin = ADMIN_EMAILS.includes(user.email);
    
    userEmail.textContent = user.email;
    loginBtn.style.display = "none";
    logoutBtn.style.display = "block";
    adminBtn.style.display = isAdmin ? "block" : "none";
    canjesBtn.style.display = isAdmin ? "block" : "none";
    couponsBtn.style.display = isAdmin ? "block" : "none";
    canjearBtn.style.display = "block";
    keysBtn.style.display = "block";
    chatBtn.style.display = "block";
    userBalance.style.display = "block";
    
    // Cargar saldo inicial
    await loadUserBalance();
    await loadPurchasedKeys();
    await checkUserPhoneVerification(user);
    await startGlobalChatListener();
    
    console.log("✅ Usuario autenticado:", user.email);
  } else {
    currentUser = null;
    isAdmin = false;
    recentPurchaseByPlan = {};
    phoneNoticeShownForUid = null;
    
    userEmail.textContent = "";
    loginBtn.style.display = "block";
    logoutBtn.style.display = "none";
    adminBtn.style.display = "none";
    canjesBtn.style.display = "none";
    couponsBtn.style.display = "none";
    canjearBtn.style.display = "none";
    keysBtn.style.display = "none";
    chatBtn.style.display = "none";
    userBalance.style.display = "none";
    keysModal.classList.add("hidden");
    chatModal.classList.add("hidden");
    couponsModal.classList.add("hidden");
    if (purchasedKeysList) {
      purchasedKeysList.innerHTML = "";
    }
    stopGlobalChatListener();
    clearChatUI();
    
    console.log("❌ Usuario cerró sesión");
  }
  
  renderProducts();
});

// ========== PRODUCTOS Y KEYS ==========

// Escuchar cambios en tiempo real desde Firestore
setTimeout(() => {
  if (!db) {
    console.error("❌ Firestore no disponible");
    renderProducts();
    updateStockInfo();
    return;
  }
  
  // Listener en tiempo real - TODOS los usuarios ven cambios automáticamente
  db.collection("productKeys").onSnapshot(
    (snapshot) => {
      keysCache = {};
      
      snapshot.forEach(doc => {
        const data = doc.data();
        keysCache[doc.id] = (data.keys || []).length;
        console.log(`📦 ${doc.id}: ${keysCache[doc.id]} keys disponibles`);
      });
      
      console.log("🔄 ✅ SINCRONIZADO - Status: ONLINE");
      renderProducts();
      updateStockInfo();
    },
    (error) => {
      console.error("❌ Error sincronizando:", error.code, error.message);
      renderProducts();
      updateStockInfo();
    }
  );
}, 500);

function renderProducts() {
  const grid = document.getElementById("productsGrid");
  
  grid.innerHTML = PLANS.map(plan => {
    const stock = keysCache[plan.id] || 0;
    const recentPurchase = recentPurchaseByPlan[plan.id];
    const hasRecentKey = recentPurchase && recentPurchase.expiresAt > Date.now();

    if (recentPurchase && !hasRecentKey) {
      delete recentPurchaseByPlan[plan.id];
    }

    let badgeHtml = "";
    
    if (plan.featured) badgeHtml = '<div class="badge">Más Popular</div>';
    if (plan.premium) badgeHtml = '<div class="badge premium-badge">Premium</div>';
    
    let cardClass = "product-card";
    if (plan.featured) cardClass += " featured";
    if (plan.premium) cardClass += " premium";
    
    const buyBtnDisabled = stock === 0 || !currentUser;
    
    return `
      <div class="${cardClass}">
        ${badgeHtml}
        <div class="card-thumb">
          <iframe
            src="https://www.youtube-nocookie.com/embed/QVs0WPXebUU?autoplay=1&mute=1&loop=1&playlist=QVs0WPXebUU&controls=0&modestbranding=1&rel=0"
            title="Video de demostracion"
            loading="lazy"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
          ></iframe>
        </div>
        <div class="card-header">
          <h2>${plan.name}</h2>
          <span class="duration">${plan.duration}</span>
        </div>
        <div class="card-body">
          <p class="card-tag">Disponible en: ${plan.duration}</p>
          <div class="price">Desde $${plan.price} USD</div>
          <div class="stock-badge" style="color: ${stock > 0 ? '#10b981' : '#ef4444'}">
            ${stock > 0 ? `✓ ${stock} disponibles` : '✗ Sin stock'}
          </div>
          <ul class="features">
            <li>✓ Soporte 24/7</li>
            <li>✓ Panel para PC</li>
          </ul>
        </div>
        <div class="card-footer">
          <button class="btn-buy" data-plan="${plan.id}" ${buyBtnDisabled ? 'disabled' : ''}>
            ${!currentUser ? 'Inicia sesión' : stock === 0 ? 'Sin stock' : 'Comprar Ahora'}
          </button>
          ${hasRecentKey ? `
            <div class="recent-key-box">
              <span class="recent-key-label">Key comprada (visible 1 min):</span>
              <span class="recent-key-value">${recentPurchase.key}</span>
              <button class="recent-key-copy" data-key="${recentPurchase.key}">Copiar</button>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }).join("");
  
  // Agregar listeners a botones de compra
  document.querySelectorAll(".btn-buy").forEach(btn => {
    btn.addEventListener("click", async () => {
      const plan = btn.dataset.plan;
      await buyProduct(plan);
    });
  });

  document.querySelectorAll(".recent-key-copy").forEach(btn => {
    btn.addEventListener("click", async () => {
      const key = btn.dataset.key;
      if (!key) return;

      try {
        await navigator.clipboard.writeText(key);
        btn.textContent = "✓ Copiado";
        setTimeout(() => {
          btn.textContent = "Copiar";
        }, 1800);
      } catch (error) {
        console.error("No se pudo copiar la key:", error);
        alert("❌ No se pudo copiar la key");
      }
    });
  });
}

function updateStockInfo() {
  const stockInfo = document.getElementById("stockInfo");
  if (!stockInfo) return;

  // Se oculta el resumen global para mostrar stock solo en cada tarjeta.
  stockInfo.innerHTML = "";
}

async function buyProduct(planId) {
  if (!currentUser) {
    alert("Debes iniciar sesión para comprar");
    return;
  }
  
  const plan = PLANS.find(p => p.id === planId);
  if (!plan) return;

  const confirmPurchase = confirm(`¿Estás seguro de comprar ${plan.name} por $${plan.price} USD?`);
  if (!confirmPurchase) {
    return;
  }

  const couponInput = prompt("Si tienes cupón de descuento, escríbelo aquí (opcional):", "");
  const couponCode = (couponInput || "").trim().toUpperCase();
  
  try {
    await waitForFirebase();
    
    if (!db) {
      throw new Error("Firebase no disponible");
    }

    const productRef = db.collection("productKeys").doc(planId);
    const walletRef = db.collection("userWallets").doc(currentUser.uid);
    const purchaseRef = db.collection("purchases").doc();

    // Descontar saldo, aplicar cupón, retirar key y registrar compra en una sola transacción.
    const result = await db.runTransaction(async (transaction) => {
      const productDoc = await transaction.get(productRef);

      if (!productDoc.exists) {
        throw new Error("❌ Sin stock disponible");
      }

      const productData = productDoc.data() || {};
      const keys = Array.isArray(productData.keys) ? productData.keys : [];

      if (keys.length === 0) {
        throw new Error("❌ Sin stock disponible");
      }

      const walletDoc = await transaction.get(walletRef);

      let currentBalance = 0;
      let createdAt = new Date();

      if (walletDoc.exists) {
        currentBalance = walletDoc.data().balance || 0;
        createdAt = walletDoc.data().createdAt || new Date();
      }

      let discountAmount = 0;
      let couponPercent = 0;
      let appliedCouponCode = "";

      if (couponCode) {
        const couponRef = db.collection("discountCoupons").doc(couponCode);
        const couponDoc = await transaction.get(couponRef);

        if (!couponDoc.exists) {
          throw new Error("❌ Cupón no válido");
        }

        const couponData = couponDoc.data() || {};
        const status = couponData.status || "inactive";
        const usedCount = couponData.usedCount || 0;
        const maxUses = couponData.maxUses || 0;
        const expiresAt = couponData.expiresAt && couponData.expiresAt.toDate ? couponData.expiresAt.toDate() : null;
        couponPercent = couponData.percent || 0;

        if (status !== "active") {
          throw new Error("❌ Cupón inactivo");
        }

        if (expiresAt && expiresAt < new Date()) {
          throw new Error("❌ Cupón expirado");
        }

        if (usedCount >= maxUses) {
          throw new Error("❌ Cupón sin usos disponibles");
        }

        if (couponPercent <= 0 || couponPercent > 90) {
          throw new Error("❌ Cupón inválido");
        }

        discountAmount = Number((plan.price * (couponPercent / 100)).toFixed(2));
        appliedCouponCode = couponCode;

        transaction.update(couponRef, {
          usedCount: usedCount + 1,
          lastUsedAt: new Date()
        });
      }

      const finalPrice = Number(Math.max(0, plan.price - discountAmount).toFixed(2));

      if (currentBalance < finalPrice) {
        throw new Error("❌ Saldo insuficiente");
      }

      const purchasedKey = keys[0];
      const remainingKeys = keys.slice(1);
      const newBalance = Number((currentBalance - finalPrice).toFixed(2));
      const purchaseDate = new Date();

      transaction.update(productRef, {
        keys: remainingKeys,
        updatedAt: purchaseDate
      });

      transaction.set(walletRef, {
        email: currentUser.email,
        balance: newBalance,
        createdAt: createdAt,
        lastPurchaseAt: purchaseDate
      }, { merge: true });

      transaction.set(purchaseRef, {
        email: currentUser.email,
        userId: currentUser.uid,
        planId: plan.id,
        plan: plan.name,
        price: finalPrice,
        originalPrice: plan.price,
        discountAmount: discountAmount,
        couponCode: appliedCouponCode || null,
        couponPercent: couponPercent || null,
        key: purchasedKey,
        purchasedAt: purchaseDate,
        status: "completed",
        balanceBefore: currentBalance,
        balanceAfter: newBalance
      });

      return {
        purchasedKey,
        remainingStock: remainingKeys.length,
        newBalance,
        finalPrice,
        discountAmount,
        appliedCouponCode
      };
    });

    let copiedToClipboard = true;
    try {
      await navigator.clipboard.writeText(result.purchasedKey);
    } catch (clipboardError) {
      copiedToClipboard = false;
      console.warn("No se pudo copiar la key al portapapeles:", clipboardError);
    }

    const discountText = result.discountAmount > 0
      ? `\nDescuento aplicado: -$${result.discountAmount.toFixed(2)}${result.appliedCouponCode ? ` (${result.appliedCouponCode})` : ""}`
      : "";

    if (copiedToClipboard) {
      alert(`✅ ¡Compra exitosa!\nTotal cobrado: $${result.finalPrice.toFixed(2)} USD${discountText}\n\nKey: ${result.purchasedKey}\n(Copiada al portapapeles)`);
    } else {
      alert(`✅ ¡Compra exitosa!\nTotal cobrado: $${result.finalPrice.toFixed(2)} USD${discountText}\n\nKey: ${result.purchasedKey}\n(Copia esta key manualmente)`);
    }

    // Actualizar UI
    recentPurchaseByPlan[planId] = {
      key: result.purchasedKey,
      expiresAt: Date.now() + 60 * 1000
    };

    setTimeout(() => {
      const purchase = recentPurchaseByPlan[planId];
      if (!purchase) return;

      if (purchase.key === result.purchasedKey && purchase.expiresAt <= Date.now()) {
        delete recentPurchaseByPlan[planId];
        renderProducts();
      }
    }, 60 * 1000 + 300);

    keysCache[planId] = result.remainingStock;
    updateBalanceDisplay(result.newBalance);
    await loadPurchasedKeys();
    renderProducts();
    updateStockInfo();
    
  } catch (error) {
    console.error("Error:", error);
    alert("❌ Error: " + (error.message || "desconocido"));
  }
}

async function loadPurchasedKeys() {
  if (!purchasedKeysList) return;

  if (!currentUser) {
    purchasedKeysList.innerHTML = "";
    return;
  }

  try {
    await waitForFirebase();

    if (!db) {
      purchasedKeysList.innerHTML = '<p class="info">No se pudo cargar tus keys</p>';
      return;
    }

    const snapshot = await db.collection("purchases")
      .where("email", "==", currentUser.email)
      .limit(50)
      .get();

    if (snapshot.empty) {
      purchasedKeysList.innerHTML = '<p class="info">No tienes compras todavía</p>';
      return;
    }

    const items = snapshot.docs
      .map(doc => doc.data())
      .filter(item => item.key)
      .sort((a, b) => {
        const timeA = a.purchasedAt && a.purchasedAt.toDate ? a.purchasedAt.toDate() : new Date(0);
        const timeB = b.purchasedAt && b.purchasedAt.toDate ? b.purchasedAt.toDate() : new Date(0);
        return timeB - timeA;
      })
      .slice(0, 10);

    if (items.length === 0) {
      purchasedKeysList.innerHTML = '<p class="info">No tienes compras todavía</p>';
      return;
    }

    purchasedKeysList.innerHTML = items.map((item) => {
      const dateValue = item.purchasedAt && item.purchasedAt.toDate ? item.purchasedAt.toDate() : new Date();
      const dateText = dateValue.toLocaleString("es-MX", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
      });

      return `
        <div class="purchase-key-item">
          <span class="purchase-key-code">${item.key}</span>
          <span class="purchase-key-plan">${item.plan || "Plan"}</span>
          <span class="purchase-key-date">${dateText}</span>
          <button class="purchase-key-copy" data-key="${item.key}">Copiar</button>
        </div>
      `;
    }).join("");

    document.querySelectorAll(".purchase-key-copy").forEach(btn => {
      btn.addEventListener("click", async () => {
        const key = btn.dataset.key;
        if (!key) return;

        try {
          await navigator.clipboard.writeText(key);
          btn.textContent = "✓ Copiado";
          setTimeout(() => {
            btn.textContent = "Copiar";
          }, 2000);
        } catch (error) {
          console.error("No se pudo copiar la key:", error);
          alert("❌ No se pudo copiar la key");
        }
      });
    });
  } catch (error) {
    console.error("Error cargando keys compradas:", error);
    purchasedKeysList.innerHTML = '<p class="error">Error cargando tus keys</p>';
  }
}

// ========== CÓDIGOS DE CANJE ==========

function generateCanje(monto, cantidad) {
  const codes = [];
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  
  for (let i = 0; i < cantidad; i++) {
    let code = "";
    for (let j = 0; j < 8; j++) {
      code += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    
    codes.push({
      code: code.toUpperCase(),
      monto: monto,
      createdAt: new Date(),
      createdBy: currentUser.email,
      status: "active"
    });
  }
  
  return codes;
}

async function saveCanjesToFirestore(codes) {
  try {
    await waitForFirebase();
    
    if (!db) {
      throw new Error("Firebase no disponible");
    }
    
    const batch = db.batch();
    
    for (const codeObj of codes) {
      const docRef = db.collection("walletCodes").doc(codeObj.code);
      batch.set(docRef, {
        monto: codeObj.monto,
        createdAt: codeObj.createdAt,
        createdBy: codeObj.createdBy,
        status: codeObj.status
      });
    }
    
    await batch.commit();
    console.log(`✅ ${codes.length} códigos guardados en Firestore`);
    return true;
  } catch (error) {
    console.error("Error guardando códigos:", error);
    throw error;
  }
}

async function loadCanjesCodes() {
  try {
    await waitForFirebase();
    
    if (!db || !currentUser) {
      document.getElementById("canjesList").innerHTML = "";
      return;
    }
    
    // Cargar códigos creados por el admin actual (sin orderBy para mayor velocidad)
    const snapshot = await db.collection("walletCodes")
      .where("createdBy", "==", currentUser.email)
      .where("status", "==", "active")
      .limit(100)
      .get();
    
    const canjesList = document.getElementById("canjesList");
    
    if (snapshot.empty) {
      canjesList.innerHTML = '<p class="info">No hay códigos activos</p>';
      return;
    }
    
    // Ordenar localmente en JavaScript (mucho más rápido que orderBy)
    const codes = snapshot.docs
      .map(doc => ({ id: doc.id, data: doc.data() }))
      .sort((a, b) => {
        const timeA = a.data.createdAt ? a.data.createdAt.toDate() : 0;
        const timeB = b.data.createdAt ? b.data.createdAt.toDate() : 0;
        return timeB - timeA;
      })
      .slice(0, 50); // Mostrar solo últimos 50
    
    canjesList.innerHTML = codes.map(({ id, data }) => `
      <div class="canje-item">
        <span class="canje-code">${id}</span>
        <span class="canje-monto">$${data.monto}</span>
        <button class="canje-copy" data-code="${id}">Copiar</button>
      </div>
    `).join("");
    
    // Agregar listeners a botones de copiar
    document.querySelectorAll(".canje-copy").forEach(btn => {
      btn.addEventListener("click", async () => {
        const code = btn.dataset.code;
        await navigator.clipboard.writeText(code);
        btn.textContent = "✓ Copiado";
        setTimeout(() => {
          btn.textContent = "Copiar";
        }, 2000);
      });
    });
    
  } catch (error) {
    console.error("Error cargando códigos:", error);
    document.getElementById("canjesList").innerHTML = `<p class="error">Error: ${error.message}</p>`;
  }
}

// Canjes form - Generar nuevos códigos
canjesForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  
  if (!currentUser || !isAdmin) {
    showMessage("canjesMessage", "❌ Solo administradores pueden generar códigos", "error");
    return;
  }
  
  try {
    const monto = parseInt(document.getElementById("canjesMonto").value);
    const cantidad = parseInt(document.getElementById("canjesCantidad").value);
    
    if (monto <= 0 || monto > 10000) {
      throw new Error("Monto debe estar entre $1 y $10,000");
    }
    
    if (cantidad <= 0 || cantidad > 100) {
      throw new Error("Cantidad debe estar entre 1 y 100");
    }
    
    showMessage("canjesMessage", "⏳ Generando códigos...", "info");
    
    // Generar códigos
    const codes = generateCanje(monto, cantidad);
    console.log(`🔑 Generados ${codes.length} códigos de $${monto}`);
    
    // Guardar en Firestore
    await saveCanjesToFirestore(codes);
    
    showMessage("canjesMessage", `✅ ${cantidad} códigos generados de $${monto} cada uno ✔️ ONLINE`, "success");
    canjesForm.reset();
    
    // Recargar lista
    await loadCanjesCodes();
    
  } catch (error) {
    console.error("Error:", error);
    showMessage("canjesMessage", "❌ Error: " + (error.message || "desconocido"), "error");
  }
});

// ========== REDENCIÓN DE CÓDIGOS ==========

async function loadUserBalance() {
  try {
    if (!currentUser) return;
    
    await waitForFirebase();
    
    if (!db) {
      console.error("❌ Firestore no disponible");
      return;
    }
    
    // Obtener o crear documento de wallet del usuario
    const walletRef = db.collection("userWallets").doc(currentUser.uid);
    const walletDoc = await walletRef.get();
    
    if (walletDoc.exists) {
      const balance = walletDoc.data().balance || 0;
      console.log(`✅ Wallet cargado. Balance: $${balance.toFixed(2)}`);
      updateBalanceDisplay(balance);
    } else {
      // Crear wallet inicial si no existe
      console.log("📝 Creando wallet inicial para:", currentUser.email);
      await walletRef.set({
        email: currentUser.email,
        balance: 0,
        createdAt: new Date(),
        redeems: 0
      }, { merge: true });
      console.log("✅ Wallet creado exitosamente");
      updateBalanceDisplay(0);
    }
  } catch (error) {
    console.error("❌ Error cargando balance:", error.code, error.message);
    // Si falla, intentar crear wallet de nuevo
    try {
      const walletRef = db.collection("userWallets").doc(currentUser.uid);
      await walletRef.set({
        email: currentUser.email,
        balance: 0,
        createdAt: new Date(),
        redeems: 0
      }, { merge: true });
      console.log("✅ Wallet creado en segundo intento");
      updateBalanceDisplay(0);
    } catch (err) {
      console.error("❌ Error creando wallet:", err.code, err.message);
      updateBalanceDisplay(0);
    }
  }
}

function updateBalanceDisplay(balance) {
  const balanceDisplay = document.getElementById("balanceDisplay");
  const userBalanceBtn = document.getElementById("userBalance");
  
  if (balanceDisplay) {
    balanceDisplay.textContent = `$${balance.toFixed(2)}`;
  }
  
  if (userBalanceBtn) {
    userBalanceBtn.textContent = `💰 $${balance.toFixed(2)}`;
  }
  
  console.log(`💵 Saldo actualizado: $${balance.toFixed(2)}`);
}

async function startGlobalChatListener() {
  try {
    await waitForFirebase();

    if (!db || !currentUser || !chatMessages) {
      return;
    }

    stopGlobalChatListener();

    if (chatStatus) {
      chatStatus.textContent = "Conectando chat...";
    }

    chatUnsubscribe = db.collection("globalChat")
      .orderBy("createdAt", "desc")
      .limit(120)
      .onSnapshot(
        (snapshot) => {
          const messages = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })).reverse();
          renderChatMessages(messages);

          if (chatStatus) {
            chatStatus.textContent = "Chat en línea";
          }
        },
        (error) => {
          console.error("❌ Error en chat global:", error);
          if (chatStatus) {
            chatStatus.textContent = "No se pudo sincronizar el chat";
          }
        }
      );
  } catch (error) {
    console.error("❌ Error iniciando chat global:", error);
  }
}

function stopGlobalChatListener() {
  if (typeof chatUnsubscribe === "function") {
    chatUnsubscribe();
  }
  chatUnsubscribe = null;
}

function clearChatUI() {
  if (chatMessages) {
    chatMessages.innerHTML = "";
  }
  if (chatInput) {
    chatInput.value = "";
  }
  if (chatStatus) {
    chatStatus.textContent = "Conectando chat...";
  }
  hideMessage("chatMessageFeedback");
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatChatTime(value) {
  if (!value || !value.toDate) return "ahora";

  const date = value.toDate();
  return date.toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function renderChatMessages(messages) {
  if (!chatMessages) return;

  const shouldStickToBottom = chatMessages.scrollTop + chatMessages.clientHeight >= chatMessages.scrollHeight - 50;

  if (!messages.length) {
    chatMessages.innerHTML = '<div class="chat-empty">Aun no hay mensajes. Se el primero en escribir.</div>';
    return;
  }

  chatMessages.innerHTML = messages.map((item) => {
    const isOwnMessage = currentUser && item.uid === currentUser.uid;
    const sender = escapeHtml(item.email || "Usuario");
    const text = escapeHtml(item.message || "");
    const time = formatChatTime(item.createdAt);

    return `
      <div class="chat-message ${isOwnMessage ? "own" : ""}">
        <div class="chat-message-meta">
          <span class="chat-sender">${sender}</span>
          <span class="chat-time">${time}</span>
        </div>
        <div class="chat-text">${text}</div>
      </div>
    `;
  }).join("");

  if (shouldStickToBottom || chatMessages.scrollTop === 0) {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
}

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!currentUser) {
    showMessage("chatMessageFeedback", "❌ Debes iniciar sesión para enviar mensajes", "error");
    return;
  }

  const messageText = chatInput.value.trim();

  if (!messageText) {
    showMessage("chatMessageFeedback", "❌ Escribe un mensaje", "error");
    return;
  }

  if (messageText.length > 300) {
    showMessage("chatMessageFeedback", "❌ El mensaje supera el límite de 300 caracteres", "error");
    return;
  }

  try {
    await waitForFirebase();

    if (!db) {
      throw new Error("Firebase no disponible");
    }

    await db.collection("globalChat").add({
      uid: currentUser.uid,
      email: currentUser.email,
      message: messageText,
      createdAt: new Date()
    });

    chatInput.value = "";
    hideMessage("chatMessageFeedback");
  } catch (error) {
    console.error("❌ Error enviando mensaje al chat:", error);
    showMessage("chatMessageFeedback", "❌ No se pudo enviar el mensaje", "error");
  }
});

async function redeemCode(code) {
  try {
    if (!currentUser) {
      throw new Error("Debes estar autenticado");
    }
    
    await waitForFirebase();
    
    if (!db) {
      throw new Error("Firebase no disponible");
    }
    
    console.log("🔍 Validando código:", code);
    const codeRef = db.collection("walletCodes").doc(code.toUpperCase());
    const walletRef = db.collection("userWallets").doc(currentUser.uid);
    
    // USAR TRANSACCIÓN para garantizar un solo uso
    console.log("🔒 Usando transacción para garantizar un solo uso...");
    
    const result = await db.runTransaction(async (transaction) => {
      // 1. Leer código dentro de la transacción
      const codeDoc = await transaction.get(codeRef);
      
      if (!codeDoc.exists) {
        throw new Error("Código no encontrado");
      }
      
      const codeData = codeDoc.data();
      console.log("✅ Código encontrado. Status:", codeData.status);
      
      // 2. Validar que el código está activo (UN SOLO USO)
      if (codeData.status === "redeemed") {
        throw new Error("❌ Este código ya fue canjeado por " + (codeData.redeemedBy || "otro usuario"));
      }
      
      if (codeData.status !== "active") {
        throw new Error("Código inválido o desactivado");
      }
      
      const monto = codeData.monto;
      
      // 3. Leer wallet dentro de la transacción
      const walletDoc = await transaction.get(walletRef);
      
      let currentBalance = 0;
      let redeemCount = 0;
      let createdAt = new Date();
      
      if (walletDoc.exists) {
        currentBalance = walletDoc.data().balance || 0;
        redeemCount = walletDoc.data().redeems || 0;
        createdAt = walletDoc.data().createdAt || new Date();
      }
      
      const newBalance = currentBalance + monto;
      console.log(`💰 $${currentBalance} + $${monto} = $${newBalance}`);
      
      // 4. MARCAR CÓDIGO COMO USADO (CRÍTICO - evita doble uso)
      transaction.update(codeRef, {
        status: "redeemed",
        redeemedBy: currentUser.email,
        redeemedAt: new Date()
      });
      
      // 5. Actualizar wallet del usuario
      transaction.set(walletRef, {
        email: currentUser.email,
        balance: newBalance,
        redeems: redeemCount + 1,
        lastRedeemedAt: new Date(),
        createdAt: createdAt
      }, { merge: true });
      
      // 6. Registrar en historial
      const historyRef = db.collection("redemptionHistory").doc();
      transaction.set(historyRef, {
        userEmail: currentUser.email,
        userId: currentUser.uid,
        code: code.toUpperCase(),
        monto: monto,
        redeemedAt: new Date(),
        newBalance: newBalance
      });
      
      return { monto, newBalance };
    });
    
    console.log("✅ Código canjeado correctamente (un solo uso garantizado)");
    return { success: true, ...result };
    
  } catch (error) {
    console.error("❌ Error canjeando código:", error.message);
    throw error;
  }
}

async function loadRedeemedCodesHistory() {
  try {
    if (!currentUser) {
      document.getElementById("historialCanje").innerHTML = "";
      return;
    }
    
    await waitForFirebase();
    
    if (!db) return;
    
    // Query optimizado: solo WHERE sin ORDER BY para velocidad máxima
    const snapshot = await db.collection("redemptionHistory")
      .where("userId", "==", currentUser.uid)
      .limit(50)
      .get();
    
    if (snapshot.empty) {
      document.getElementById("historialCanje").innerHTML = "";
      return;
    }
    
    // Ordenar localmente (mucho más rápido que orderBy en Firestore)
    const items = snapshot.docs
      .map(doc => doc.data())
      .sort((a, b) => {
        const timeA = a.redeemedAt ? a.redeemedAt.toDate() : new Date(0);
        const timeB = b.redeemedAt ? b.redeemedAt.toDate() : new Date(0);
        return timeB - timeA;
      })
      .slice(0, 10); // Mostrar solo últimos 10
    
    let historialHtml = `<div class="historial-title">📋 Últimos canjes:</div>`;
    
    items.forEach(data => {
      const fecha = data.redeemedAt.toDate();
      const fechaFormato = fecha.toLocaleDateString('es-MX', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
      
      historialHtml += `
        <div class="historial-item">
          <span class="historial-code">${data.code}</span>
          <span class="historial-monto">+$${data.monto.toFixed(2)}</span>
          <span class="historial-fecha">${fechaFormato}</span>
        </div>
      `;
    });
    
    document.getElementById("historialCanje").innerHTML = historialHtml;
    
  } catch (error) {
    console.error("Error cargando historial:", error);
  }
}

// Canjear form - Redención de códigos
canjearForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  
  if (!currentUser) {
    showMessage("canjearMessage", "❌ Debes iniciar sesión", "error");
    return;
  }
  
  try {
    const code = document.getElementById("codigoInput").value.trim().toUpperCase();
    
    if (!code) {
      throw new Error("Ingresa un código");
    }
    
    if (code.length !== 8) {
      throw new Error("El código debe tener 8 caracteres");
    }
    
    showMessage("canjearMessage", "⏳ Validando código...", "info");
    
    const result = await redeemCode(code);
    
    showMessage("canjearMessage", `✅ ¡Código canjeado! +$${result.monto.toFixed(2)} agregado. Nuevo saldo: $${result.newBalance.toFixed(2)}`, "success");
    
    canjearForm.reset();
    
    // Actualizar balance display
    updateBalanceDisplay(result.newBalance);
    
    // Recargar historial
    await loadRedeemedCodesHistory();
    
  } catch (error) {
    console.error("Error:", error);
    showMessage("canjearMessage", "❌ " + (error.message || "Error desconocido"), "error");
  }
});

// ========== UTILIDADES ===========

function showMessage(elementId, message, type) {
  const messageEl = document.getElementById(elementId);
  if (!messageEl) return;
  
  messageEl.textContent = message;
  messageEl.className = `message ${type}`;
}

function hideMessage(elementId) {
  const messageEl = document.getElementById(elementId);
  if (!messageEl) return;

  messageEl.textContent = "";
  messageEl.className = "message";
}

// Inicializar
console.log("✅ Aplicación lista");
