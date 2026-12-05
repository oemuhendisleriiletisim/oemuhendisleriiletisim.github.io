(() => {
  "use strict";

  const commentsData = Array.isArray(window.commentsData) ? window.commentsData : [];
  const categoryMeta = window.categoryMeta || {
    all: { label: "Tümü" },
    genel: { label: "Genel Gönderiler" },
    baskan: { label: "Başkan Paylaşımları" },
    kurum: { label: "Kurum / Bakanlık" },
    kadro: { label: "Kadro Yorumları" },
  };
  const siteConfig = window.siteConfig || {
    campaignTag: "#OEMeKADRO",
    instagramHandle: "@oemuhendisleri",
    instagramUrl: "https://www.instagram.com/oemuhendisleri/",
    twitterHandle: "@oemuhendisleri",
    twitterUrl: "https://x.com/oemuhendisleri",
    contactEmail: "oemuhendisleri@gmail.com",
  };

  const platformMeta = {
    instagram: {
      name: "Instagram",
      heading: "Instagram — Aktif Etiket Formatı",
      mention: "@hturkyilmazomo",
    },
    twitter: {
      name: "X (Twitter)",
      heading: "X (Twitter) — Aktif Etiket Formatı",
      mention: "@HTurkyilmazOMO",
    },
  };

  // Uygulama Durumu
  const state = {
    platform: "instagram",
    category: "all",
    copiedIds: new Set(),
    lastRandomComment: null,
    highlightedId: null,
    isTransitioning: false,
  };

  // DOM Referansları — Karşılama Ekranı
  const entryScreenEl = document.getElementById("entryScreen");
  const appScreenEl = document.getElementById("appScreen");
  const entryChoiceBtns = document.querySelectorAll("[data-enter-platform]");
  const entryCountInstagramEl = document.getElementById("entry-count-instagram");
  const entryCountTwitterEl = document.getElementById("entry-count-twitter");

  // DOM Referansları — Sabit Üst Çubuk & Ana Ekran
  const backToEntryBtn = document.getElementById("backToEntryBtn");
  const platformTabs = document.querySelectorAll(".header-tab");
  const countInstagramEl = document.getElementById("count-instagram");
  const countTwitterEl = document.getElementById("count-twitter");
  const activePlatformHeadingEl = document.getElementById("activePlatformHeading");
  const activePlatformSubEl = document.getElementById("activePlatformSub");

  const categoryFiltersEl = document.getElementById("categoryFilters");
  const commentsListEl = document.getElementById("commentsList");
  const visibleCountEl = document.getElementById("visibleCount");

  const randomCopyBtn = document.getElementById("randomCopyBtn");
  const randomBtnLabel = document.getElementById("randomBtnLabel");
  const randomDescEl = document.getElementById("randomDesc");
  const randomResultEl = document.getElementById("randomResult");
  const randomResultNumberEl = document.getElementById("randomResultNumber");
  const randomResultCategoryEl = document.getElementById("randomResultCategory");
  const randomResultTextEl = document.getElementById("randomResultText");
  const randomResultRecopyBtn = document.getElementById("randomResultRecopy");

  const campaignBadgeBtn = document.getElementById("campaignBadge");
  const hashtagChipsEl = document.getElementById("hashtagChips");
  const copyAllHashtagsBtn = document.getElementById("copyAllHashtagsBtn");

  // DOM Referansları — İletişim Penceresi (Modal)
  const openContactBtns = document.querySelectorAll("[data-open-contact]");
  const contactModalEl = document.getElementById("contactModal");
  const closeContactModalBtn = document.getElementById("closeContactModalBtn");
  const contactInstagramLink = document.getElementById("contactInstagramLink");
  const contactInstagramHandle = document.getElementById("contactInstagramHandle");
  const contactTwitterLink = document.getElementById("contactTwitterLink");
  const contactTwitterHandle = document.getElementById("contactTwitterHandle");
  const contactEmailLink = document.getElementById("contactEmailLink");
  const contactEmailValue = document.getElementById("contactEmailValue");
  const copyEmailBtn = document.getElementById("copyEmailBtn");

  const toastEl = document.getElementById("toast");

  let toastTimer = null;
  let randomBtnTimer = null;

  // =========================================================
  // Yardımcı Fonksiyonlar
  // =========================================================
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatCommentHtml(text) {
    const escaped = escapeHtml(text);
    return escaped
      .replace(/(^|\s)(@[A-Za-z0-9_.]+)/g, '$1<span class="mention">$2</span>')
      .replace(/(^|\s)(#[A-Za-z0-9_ÇçĞğİıÖöŞşÜü]+)/g, '$1<span class="hashtag">$2</span>');
  }

  function getCategoryLabel(key) {
    return categoryMeta[key] ? categoryMeta[key].label : key;
  }

  function getPlatformComments(platform) {
    return commentsData.filter((item) => item.platform === platform);
  }

  function getFilteredComments() {
    return commentsData.filter((item) => {
      if (item.platform !== state.platform) return false;
      if (state.category !== "all" && item.category !== state.category) return false;
      return true;
    });
  }

  /**
   * Mobil webview (Instagram/WhatsApp içi tarayıcı — iOS & Android) uyumlu pano kopyalama
   */
  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Kısıtlı uygulama içi tarayıcıda textarea fallback yöntemine geç
      }
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.contentEditable = "true";
    textarea.style.position = "fixed";
    textarea.style.top = "0";
    textarea.style.left = "0";
    textarea.style.width = "1px";
    textarea.style.height = "1px";
    textarea.style.padding = "0";
    textarea.style.border = "0";
    textarea.style.outline = "none";
    textarea.style.boxShadow = "none";
    textarea.style.background = "transparent";
    textarea.style.fontSize = "16px"; // iOS Safari/WebView otomatik yakınlaştırmasını önler
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);

    let success = false;
    try {
      textarea.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(textarea);
      const selection = window.getSelection();
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
      textarea.setSelectionRange(0, textarea.value.length);
      success = document.execCommand("copy");
      if (selection) {
        selection.removeAllRanges();
      }
    } catch (_) {
      success = false;
    }

    document.body.removeChild(textarea);
    return success;
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  // =========================================================
  // Ekran Geçişleri (Karşılama Ekranı <-> Ana Ekran)
  // =========================================================
  function enterPlatform(platform) {
    if (state.isTransitioning) return;
    state.isTransitioning = true;

    applyPlatformState(platform);

    entryScreenEl.classList.add("is-exiting");
    setTimeout(() => {
      entryScreenEl.hidden = true;
      entryScreenEl.classList.remove("is-exiting");
      appScreenEl.hidden = false;
      window.scrollTo({ top: 0, behavior: "instant" });
      state.isTransitioning = false;
    }, 240);
  }

  function returnToEntryScreen() {
    if (state.isTransitioning) return;
    appScreenEl.hidden = true;
    entryScreenEl.hidden = false;
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // =========================================================
  // Arayüz Oluşturma (Render)
  // =========================================================
  function updatePlatformCounts() {
    const igCount = String(getPlatformComments("instagram").length);
    const twCount = String(getPlatformComments("twitter").length);

    if (countInstagramEl) countInstagramEl.textContent = igCount;
    if (countTwitterEl) countTwitterEl.textContent = twCount;
    if (entryCountInstagramEl) entryCountInstagramEl.textContent = igCount;
    if (entryCountTwitterEl) entryCountTwitterEl.textContent = twCount;
  }

  function updatePlatformBanner() {
    const meta = platformMeta[state.platform] || platformMeta.instagram;
    if (activePlatformHeadingEl) {
      activePlatformHeadingEl.textContent = meta.heading;
    }
    if (activePlatformSubEl) {
      activePlatformSubEl.innerHTML = `Aktif etiket formatı: <strong>${escapeHtml(
        meta.mention
      )}</strong> · <strong>#OEMeKADRO</strong> · <strong>#OEMe250KADRO</strong> · <strong>#OrmanEndüstri</strong>`;
    }
  }

  function updateRandomDescription() {
    const meta = platformMeta[state.platform] || platformMeta.instagram;
    const categoryText =
      state.category === "all"
        ? "tüm yorumlardan"
        : `"${getCategoryLabel(state.category)}" kategorisinden`;

    randomDescEl.textContent = `${meta.name} için ${categoryText} rastgele bir yorum seçer ve panoya kopyalar.`;
  }

  function renderCategoryFilters() {
    const platformItems = getPlatformComments(state.platform);
    const categoryKeys = Object.keys(categoryMeta);

    const fragment = document.createDocumentFragment();

    categoryKeys.forEach((key) => {
      const count =
        key === "all"
          ? platformItems.length
          : platformItems.filter((item) => item.category === key).length;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-chip" + (state.category === key ? " is-active" : "");
      btn.dataset.category = key;
      btn.setAttribute("aria-pressed", state.category === key ? "true" : "false");
      btn.innerHTML = `
        <span>${escapeHtml(getCategoryLabel(key))}</span>
        <span class="filter-chip-count">${count}</span>
      `;
      fragment.appendChild(btn);
    });

    categoryFiltersEl.innerHTML = "";
    categoryFiltersEl.appendChild(fragment);
  }

  function renderComments() {
    const items = getFilteredComments();
    visibleCountEl.textContent = `${items.length} yorum gösteriliyor`;
    commentsListEl.setAttribute("aria-labelledby", `tab-${state.platform}`);

    if (items.length === 0) {
      commentsListEl.innerHTML = `
        <div class="empty-state">
          Bu platform ve kategori için henüz yorum eklenmemiş.
        </div>
      `;
      return;
    }

    const fragment = document.createDocumentFragment();

    items.forEach((item) => {
      const card = document.createElement("article");
      card.className = "comment-card";
      card.dataset.id = String(item.id);
      if (state.highlightedId === item.id) {
        card.classList.add("is-highlighted");
      }

      const isUsed = state.copiedIds.has(item.id);

      card.innerHTML = `
        <div class="comment-card-header">
          <div class="comment-meta-left">
            <span class="comment-id">#${escapeHtml(item.id)}</span>
            <span class="category-tag">${escapeHtml(getCategoryLabel(item.category))}</span>
          </div>
          ${isUsed ? '<span class="used-indicator">Kullanıldı</span>' : ""}
        </div>
        <p class="comment-text">${formatCommentHtml(item.text)}</p>
        <button type="button" class="btn-copy" data-copy-id="${escapeHtml(item.id)}">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          <span>Yorumu Kopyala</span>
        </button>
      `;

      fragment.appendChild(card);
    });

    commentsListEl.innerHTML = "";
    commentsListEl.appendChild(fragment);
  }

  function applyButtonCopiedState(button) {
    if (!button) return;

    if (button._resetTimer) {
      clearTimeout(button._resetTimer);
    }

    button.classList.add("is-copied");
    button.innerHTML = `
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
      <span>Kopyalandı ✓</span>
    `;

    button._resetTimer = setTimeout(() => {
      button.classList.remove("is-copied");
      button.innerHTML = `
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
        <span>Yorumu Kopyala</span>
      `;
    }, 2000);
  }

  function markCardAsUsed(commentId) {
    state.copiedIds.add(commentId);
    const card = commentsListEl.querySelector(`.comment-card[data-id="${commentId}"]`);
    if (!card) return;

    const header = card.querySelector(".comment-card-header");
    if (header && !header.querySelector(".used-indicator")) {
      const badge = document.createElement("span");
      badge.className = "used-indicator";
      badge.textContent = "Kullanıldı";
      header.appendChild(badge);
    }
  }

  function highlightCard(commentId) {
    state.highlightedId = commentId;
    commentsListEl.querySelectorAll(".comment-card.is-highlighted").forEach((el) => {
      el.classList.remove("is-highlighted");
    });

    const target = commentsListEl.querySelector(`.comment-card[data-id="${commentId}"]`);
    if (target) {
      target.classList.add("is-highlighted");
    }
  }

  // =========================================================
  // Etkileşimler
  // =========================================================
  function applyPlatformState(platform) {
    state.platform = platform;
    state.category = "all";
    state.highlightedId = null;

    platformTabs.forEach((tab) => {
      const isActive = tab.dataset.platform === platform;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    randomResultEl.hidden = true;
    state.lastRandomComment = null;

    updatePlatformBanner();
    updateRandomDescription();
    renderCategoryFilters();
    renderComments();
  }

  function switchPlatform(platform) {
    if (state.platform === platform) return;
    applyPlatformState(platform);
  }

  function switchCategory(category) {
    if (state.category === category) return;
    state.category = category;

    updateRandomDescription();
    renderCategoryFilters();
    renderComments();
  }

  async function handleRandomCopy() {
    const pool = getFilteredComments();
    if (pool.length === 0) {
      showToast("Bu görünümde kopyalanacak yorum bulunamadı.");
      return;
    }

    // Önce bu oturumda henüz kullanılmamış yorumları önceliklendir
    const unusedPool = pool.filter((item) => !state.copiedIds.has(item.id));
    let candidates = unusedPool.length > 0 ? unusedPool : pool;

    // Mümkünse bir önceki seçilen yorumu arka arkaya tekrarlama
    if (candidates.length > 1 && state.lastRandomComment) {
      candidates = candidates.filter((item) => item.id !== state.lastRandomComment.id);
    }

    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    const copied = await copyToClipboard(picked.text);

    if (!copied) {
      showToast("Kopyalama başarısız oldu. Metni manuel seçebilirsiniz.");
      return;
    }

    state.lastRandomComment = picked;
    markCardAsUsed(picked.id);
    highlightCard(picked.id);

    // Önizleme alanını güncelle
    randomResultNumberEl.textContent = `#${picked.id}`;
    randomResultCategoryEl.textContent = getCategoryLabel(picked.category);
    randomResultTextEl.innerHTML = formatCommentHtml(picked.text);
    randomResultEl.hidden = false;

    // Buton geri bildirimi (2 saniye)
    clearTimeout(randomBtnTimer);
    randomCopyBtn.classList.add("is-copied");
    randomBtnLabel.textContent = `#${picked.id} Kopyalandı ✓`;

    randomBtnTimer = setTimeout(() => {
      randomCopyBtn.classList.remove("is-copied");
      randomBtnLabel.textContent = "Rastgele Yorum Seç ve Kopyala";
    }, 2000);

    showToast(`#${picked.id} numaralı yorum panoya kopyalandı ✓`);
  }

  // =========================================================
  // Olay Dinleyicileri
  // =========================================================
  entryChoiceBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      enterPlatform(btn.dataset.enterPlatform);
    });
  });

  if (backToEntryBtn) {
    backToEntryBtn.addEventListener("click", returnToEntryScreen);
  }

  platformTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      switchPlatform(tab.dataset.platform);
    });
  });

  categoryFiltersEl.addEventListener("click", (event) => {
    const chip = event.target.closest(".filter-chip");
    if (!chip) return;
    switchCategory(chip.dataset.category);
  });

  commentsListEl.addEventListener("click", async (event) => {
    const btn = event.target.closest(".btn-copy");
    if (!btn) return;

    const id = Number(btn.dataset.copyId);
    const comment = commentsData.find((item) => item.id === id);
    if (!comment) return;

    const copied = await copyToClipboard(comment.text);
    if (!copied) {
      showToast("Kopyalama başarısız oldu. Lütfen tekrar deneyin.");
      return;
    }

    applyButtonCopiedState(btn);
    markCardAsUsed(comment.id);
    highlightCard(comment.id);
    showToast(`#${comment.id} numaralı yorum kopyalandı ✓`);
  });

  randomCopyBtn.addEventListener("click", handleRandomCopy);

  randomResultRecopyBtn.addEventListener("click", async () => {
    if (!state.lastRandomComment) return;
    const copied = await copyToClipboard(state.lastRandomComment.text);
    if (copied) {
      showToast(`#${state.lastRandomComment.id} tekrar kopyalandı ✓`);
    }
  });

  if (campaignBadgeBtn) {
    campaignBadgeBtn.addEventListener("click", async () => {
      const copied = await copyToClipboard(siteConfig.campaignTag);
      if (copied) {
        showToast(`${siteConfig.campaignTag} etiketi kopyalandı ✓`);
      }
    });
  }

  if (hashtagChipsEl) {
    hashtagChipsEl.addEventListener("click", async (event) => {
      const chip = event.target.closest(".hashtag-chip");
      if (!chip) return;

      const tag = chip.dataset.hashtag || chip.textContent.trim();
      const copied = await copyToClipboard(tag);
      if (!copied) {
        showToast("Kopyalama başarısız oldu. Lütfen tekrar deneyin.");
        return;
      }

      if (chip._resetTimer) {
        clearTimeout(chip._resetTimer);
      }

      chip.classList.add("is-copied");
      chip.textContent = `${tag} ✓`;
      chip._resetTimer = setTimeout(() => {
        chip.classList.remove("is-copied");
        chip.textContent = tag;
      }, 1800);

      showToast(`${tag} panoya kopyalandı ✓`);
    });
  }

  if (copyAllHashtagsBtn) {
    copyAllHashtagsBtn.addEventListener("click", async () => {
      const bulkText =
        siteConfig.hashtagBulkText ||
        "#OEMeKADRO #OEMe250KADRO #OrmanEndüstri #OrmanEndüstriMühendisi";
      const copied = await copyToClipboard(bulkText);
      if (!copied) {
        showToast("Kopyalama başarısız oldu. Lütfen tekrar deneyin.");
        return;
      }

      if (copyAllHashtagsBtn._resetTimer) {
        clearTimeout(copyAllHashtagsBtn._resetTimer);
      }

      copyAllHashtagsBtn.classList.add("is-copied");
      copyAllHashtagsBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span>Kopyalandı ✓</span>
      `;

      copyAllHashtagsBtn._resetTimer = setTimeout(() => {
        copyAllHashtagsBtn.classList.remove("is-copied");
        copyAllHashtagsBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          <span>Tümünü Kopyala</span>
        `;
      }, 2000);

      showToast("Tüm hashtagler kopyalandı ✓");
    });
  }

  // =========================================================
  // İletişim Penceresi (Modal)
  // =========================================================
  function openContactModal() {
    if (!contactModalEl) return;
    contactModalEl.hidden = false;
    document.body.style.overflow = "hidden";
    if (closeContactModalBtn) {
      closeContactModalBtn.focus();
    }
  }

  function closeContactModal() {
    if (!contactModalEl || contactModalEl.hidden) return;
    contactModalEl.hidden = true;
    document.body.style.overflow = "";
  }

  openContactBtns.forEach((btn) => {
    btn.addEventListener("click", openContactModal);
  });

  if (closeContactModalBtn) {
    closeContactModalBtn.addEventListener("click", closeContactModal);
  }

  if (contactModalEl) {
    contactModalEl.addEventListener("click", (event) => {
      if (event.target === contactModalEl) {
        closeContactModal();
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && contactModalEl && !contactModalEl.hidden) {
      closeContactModal();
    }
  });

  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = siteConfig.contactEmail || "oemuhendisleri@gmail.com";
      const copied = await copyToClipboard(email);
      if (!copied) {
        showToast("E-posta kopyalanamadı. Lütfen tekrar deneyin.");
        return;
      }

      if (copyEmailBtn._resetTimer) {
        clearTimeout(copyEmailBtn._resetTimer);
      }

      copyEmailBtn.classList.add("is-copied");
      copyEmailBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span>Kopyalandı ✓</span>
      `;

      copyEmailBtn._resetTimer = setTimeout(() => {
        copyEmailBtn.classList.remove("is-copied");
        copyEmailBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          <span>Kopyala</span>
        `;
      }, 2000);

      showToast("E-posta adresi panoya kopyalandı ✓");
    });
  }

  // =========================================================
  // Başlatma
  // =========================================================
  function init() {
    if (contactInstagramLink && siteConfig.instagramUrl) {
      contactInstagramLink.href = siteConfig.instagramUrl;
    }
    if (contactInstagramHandle && siteConfig.instagramHandle) {
      contactInstagramHandle.textContent = siteConfig.instagramHandle;
    }
    if (contactTwitterLink && siteConfig.twitterUrl) {
      contactTwitterLink.href = siteConfig.twitterUrl;
    }
    if (contactTwitterHandle && siteConfig.twitterHandle) {
      contactTwitterHandle.textContent = siteConfig.twitterHandle;
    }
    if (contactEmailLink && siteConfig.contactEmail) {
      contactEmailLink.href = `mailto:${siteConfig.contactEmail}`;
    }
    if (contactEmailValue && siteConfig.contactEmail) {
      contactEmailValue.textContent = siteConfig.contactEmail;
    }

    updatePlatformCounts();
    applyPlatformState("instagram");
  }

  init();
})();
