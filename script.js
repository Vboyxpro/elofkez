const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxFFPJCOATC73gStdo4BgJNH0WFf-MmSoIZgYZfItFQ25yxsLWaxeFL2fuoujkfcnsw/exec";

let currentUser = JSON.parse(localStorage.getItem("subkiller_user")) || null;
let isLoginMode = true;
let allSubscriptions = [];

// DOM elemek
const authScreen = document.getElementById("auth-screen");
const appScreen = document.getElementById("app-screen");
const authTitle = document.getElementById("auth-title");
const authForm = document.getElementById("auth-form");
const authEmail = document.getElementById("auth-email");
const authUsername = document.getElementById("auth-username");
const authPassword = document.getElementById("auth-password");
const authCode = document.getElementById("auth-code");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authMsg = document.getElementById("auth-msg");
const togglePrompt = document.getElementById("toggle-prompt");
const toggleAuthBtn = document.getElementById("toggle-auth-btn");

const userNameDisplay = document.getElementById("user-name-display");
const logoutBtn = document.getElementById("logout-btn");
const monthlyTotalEl = document.getElementById("monthly-total");
const yearlyTotalEl = document.getElementById("yearly-total");
const trialTotalEl = document.getElementById("trial-total");
const savedTotalEl = document.getElementById("saved-total");
const categoryCard = document.getElementById("category-card");
const categoryBars = document.getElementById("category-bars");
const subForm = document.getElementById("sub-form");
const addSubBtn = document.getElementById("add-sub-btn");
const filterSelect = document.getElementById("filter-select");
const subListEl = document.getElementById("sub-list");

// Indítás
function init() {
    if (currentUser) {
        showApp();
    } else {
        showAuth();
    }
}

function showAuth() {
    authScreen.classList.remove("hidden");
    appScreen.classList.add("hidden");
}

function showApp() {
    authScreen.classList.add("hidden");
    appScreen.classList.remove("hidden");
    userNameDisplay.textContent = currentUser.username;
    adatokatBetolt();
}

// Bejelentkezés / Regisztráció váltása
toggleAuthBtn.addEventListener("click", () => {
    isLoginMode = !isLoginMode;
    authTitle.textContent = isLoginMode ? "Bejelentkezés" : "Regisztráció";
    authSubmitBtn.textContent = isLoginMode ? "Belépés" : "Fiók létrehozása";
    togglePrompt.textContent = isLoginMode ? "Nincs még fiókod?" : "Már van fiókod?";
    toggleAuthBtn.textContent = isLoginMode ? "Regisztráció" : "Bejelentkezés";
    authMsg.classList.add("hidden");

    if (isLoginMode) {
        authUsername.classList.add("hidden");
        authUsername.required = false;
        authCode.classList.add("hidden");
    } else {
        authUsername.classList.remove("hidden");
        authUsername.required = true;
        authCode.classList.remove("hidden");
    }
});

// Auth űrlap beküldése
authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authSubmitBtn.disabled = true;
    authSubmitBtn.textContent = "Folyamatban...";
    authMsg.classList.add("hidden");

    const params = new URLSearchParams({
        action: isLoginMode ? "login" : "register",
        email: authEmail.value.trim(),
        password: authPassword.value,
        username: authUsername.value.trim(),
        code: authCode.value.trim()
    });

    try {
        const res = await fetch(`${SCRIPT_URL}?${params.toString()}`);
        const result = await res.json();

        if (result.status === "ok") {
            if (isLoginMode) {
                currentUser = result.user;
                localStorage.setItem("subkiller_user", JSON.stringify(currentUser));
                authForm.reset();
                showApp();
            } else {
                authMsg.textContent = result.message;
                authMsg.className = "status-msg success";
                authMsg.classList.remove("hidden");
                toggleAuthBtn.click();
            }
        } else {
            authMsg.textContent = result.message;
            authMsg.className = "status-msg error";
            authMsg.classList.remove("hidden");
        }
    } catch (err) {
        authMsg.textContent = "Hálózati hiba történt!";
        authMsg.className = "status-msg error";
        authMsg.classList.remove("hidden");
    } finally {
        authSubmitBtn.disabled = false;
        authSubmitBtn.textContent = isLoginMode ? "Belépés" : "Fiók létrehozása";
    }
});

logoutBtn.addEventListener("click", () => {
    currentUser = null;
    localStorage.removeItem("subkiller_user");
    showAuth();
});
function napokSzamitasa(datumStr) {
    const ma = new Date();
    ma.setHours(0, 0, 0, 0);
    const cel = new Date(datumStr);
    cel.setHours(0, 0, 0, 0);
    return Math.round((cel - ma) / (1000 * 60 * 60 * 24));
}

// Google Naptár emlékeztető link generálása
function naptarLinkKeszites(item) {
    const d = new Date(item.lejarat);
    let datum = "";
    if (!isNaN(d.getTime())) {
        const ev = d.getFullYear();
        const ho = String(d.getMonth() + 1).padStart(2, "0");
        const nap = String(d.getDate()).padStart(2, "0");
        datum = `${ev}${ho}${nap}`;
    } else {
        datum = item.lejarat.replace(/[^0-9]/g, "").slice(0, 8);
    }

    const cim = encodeURIComponent(`⚠️ Sub-Killer: ${item.nev} lejár (${item.ar} Ft)`);
    const leiras = encodeURIComponent(`Ne felejtsd el lemondani! ${item.link ? "Link: " + item.link : ""}`);
    return `https://google.com/calendar/render{cim}&dates=${datum}/${datum}&details=${leiras}`;
}

// Adatok betöltése a táblázatból
async function adatokatBetolt() {
    subListEl.innerHTML = '<p class="muted-text">Adatok betöltése...</p>';
    try {
        const res = await fetch(`${SCRIPT_URL}?action=get_data&email=${encodeURIComponent(currentUser.email)}`);
        const data = await res.json();

        if (data.status === "ok") {
            allSubscriptions = data.lista.sort((a, b) => new Date(a.lejarat) - new Date(b.lejarat));
            savedTotalEl.textContent = Number(data.saved_money || 0).toLocaleString("hu-HU") + " Ft";
            statisztikaFrissites();
            listaKirajzolas();
        }
    } catch (err) {
        subListEl.innerHTML = '<p class="muted-text" style="color:#ef4444;">Hiba az adatok betöltésekor.</p>';
    }
}

// 4 pénzügyi mutató + kategória bontás számítása
function statisztikaFrissites() {
    let aktivHavi = 0;
    let aktivEves = 0;
    let probaVeszely = 0;
    let katOsszegek = {};

    allSubscriptions.forEach(item => {
        const haviErtek = item.ciklus === "havi" ? item.ar : Math.round(item.ar / 12);
        const evesErtek = item.ciklus === "havi" ? item.ar * 12 : item.ar;

        if (item.tipus === "probanap") {
            probaVeszely += item.ar;
        } else {
            aktivHavi += haviErtek;
            aktivEves += evesErtek;
        }

        katOsszegek[item.kategoria] = (katOsszegek[item.kategoria] || 0) + haviErtek;
    });

    monthlyTotalEl.textContent = aktivHavi.toLocaleString("hu-HU") + " Ft";
    yearlyTotalEl.textContent = aktivEves.toLocaleString("hu-HU") + " Ft";
    trialTotalEl.textContent = probaVeszely.toLocaleString("hu-HU") + " Ft";

    // Kategória sávok kirajzolása
    const osszesHavi = aktivHavi + probaVeszely;
    if (osszesHavi > 0) {
        categoryCard.classList.remove("hidden");
        categoryBars.innerHTML = "";
        Object.keys(katOsszegek).forEach(kat => {
            const szazalek = Math.round((katOsszegek[kat] / osszesHavi) * 100);
            categoryBars.innerHTML += `
                <div class="cat-row">
                    <div class="cat-info">
                        <span>${kat}</span>
                        <span><strong>${katOsszegek[kat].toLocaleString("hu-HU")} Ft/hó</strong> (${szazalek}%)</span>
                    </div>
                    <div class="cat-bar-bg">
                        <div class="cat-bar-fill" style="width: ${szazalek}%"></div>
                    </div>
                </div>
            `;
        });
    } else {
        categoryCard.classList.add("hidden");
    }
}

// Lista megjelenítése szűrővel
function listaKirajzolas() {
    const szuro = filterSelect.value;
    const szurtLista = allSubscriptions.filter(item => szuro === "all" || item.tipus === szuro);

    subListEl.innerHTML = "";
    if (szurtLista.length === 0) {
        subListEl.innerHTML = '<p class="muted-text">Nincs megjeleníthető tétel ebben a nézetben.</p>';
        return;
    }

    szurtLista.forEach(item => {
        const napok = napokSzamitasa(item.lejarat);
        let statusClass = "";
        let napokSzoveg = `${napok} nap múlva`;

        if (napok < 0) {
            statusClass = "urgent";
            napokSzoveg = `Lejárt (${Math.abs(napok)} napja)!`;
        } else if (napok === 0) {
            statusClass = "urgent";
            napokSzoveg = "⚠️ MA VONJA LE!";
        } else if (napok <= 3) {
            statusClass = "warning";
            napokSzoveg = `🔥 ${napok} nap múlva!`;
        }

        const div = document.createElement("div");
        div.className = `sub-item ${statusClass}`;
        div.innerHTML = `
            <div class="sub-info">
                <h4>${item.nev} ${item.tipus === "probanap" ? "⏳" : "🔄"}</h4>
               <div class="sub-meta">${item.ar.toLocaleString("hu-HU")} Ft / ${item.ciklus} • ${new Date(item.lejarat).toLocaleDateString('hu-HU')}</div>
                <div class="badges-row">
                    <span class="days-badge">${napokSzoveg}</span>
                    <span class="cat-badge">${item.kategoria}</span>
                </div>
            </div>
            <div class="sub-actions">
                <a href="${naptarLinkKeszites(item)}" target="_blank" class="action-link cal-link">📅 Naptárba</a>
                ${item.link ? `<a href="${item.link}" target="_blank" class="action-link">Lemondás ↗</a>` : ""}
                <button class="del-btn" onclick="tetelLemondva('${item.id}', ${item.ar})">Lemondva ✓</button>
            </div>
        `;
        subListEl.appendChild(div);
    });
}

filterSelect.addEventListener("change", listaKirajzolas);

// Új tétel mentése
subForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    addSubBtn.disabled = true;
    addSubBtn.textContent = "Mentés...";

    const params = new URLSearchParams({
        action: "add",
        email: currentUser.email,
        nev: document.getElementById("sub-name").value.trim(),
        ar: document.getElementById("sub-price").value,
        tipus: document.getElementById("sub-type").value,
        ciklus: document.getElementById("sub-cycle").value,
        kategoria: document.getElementById("sub-category").value,
        lejarat: document.getElementById("sub-date").value,
        link: document.getElementById("sub-link").value.trim()
    });

    try {
        await fetch(`${SCRIPT_URL}?${params.toString()}`);
        subForm.reset();
        await adatokatBetolt();
    } catch (err) {
        alert("Nem sikerült elmenteni!");
    } finally {
        addSubBtn.disabled = false;
        addSubBtn.textContent = "Védelem bekapcsolása";
    }
});

// Lemondva gomb (törli + hozzáadja a megspórolt pénzhez)
window.tetelLemondva = async function(id, ar) {
    if (!confirm(`Sikeresen lemondtad? A(z) ${ar.toLocaleString("hu-HU")} Ft hozzáadódik a megspórolt pénzedhez!`)) return;
    try {
        await fetch(`${SCRIPT_URL}?action=cancel&id=${encodeURIComponent(id)}&email=${encodeURIComponent(currentUser.email)}`);
        await adatokatBetolt();
    } catch (err) {
        alert("Hiba történt a lemondás rögzítésekor.");
    }
};

init();
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .catch(err => console.log('SW hiba:', err));
    });
}

let deferredPrompt;
const pwaBanner = document.getElementById('pwa-banner');
const pwaInstallBtn = document.getElementById('pwa-install-btn');
const pwaCloseBtn = document.getElementById('pwa-close-btn');

// Ha még nincs telepítve az app, megjelenítjük a bannert
if (!window.matchMedia('(display-mode: standalone)').matches) {
    pwaBanner.classList.remove('hidden');
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    pwaBanner.classList.remove('hidden');
});

pwaInstallBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            pwaBanner.classList.add('hidden');
        }
        deferredPrompt = null;
    } else {
        alert("A telepítéshez nyomj a böngésző menüjében (három pont vagy Megosztás ikon) a 'Hozzáadás a kezdőképernyőhöz' / 'App telepítése' gombra!");
    }
});

pwaCloseBtn.addEventListener('click', () => {
    pwaBanner.classList.add('hidden');
});

window.addEventListener('appinstalled', () => {
    pwaBanner.classList.add('hidden');
});
