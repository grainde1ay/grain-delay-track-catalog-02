// catalog-state.js — Step 3: Persistent Ratings, Tags, Backup/Restore & Keyboard Shortcuts
(() => {
  const REVIEW_KEY = "grain_delay_reviews_v1";
  const HOT_CUE_KEY = "grain_delay_hot_cues_v1";

  const trackNumEl = document.getElementById("playerTrackNumber");
  const energyGroup = document.getElementById("energyScores");
  const bassGroup = document.getElementById("bassScores");
  const stageGroup = document.getElementById("stageButtons");
  const tagGroup = document.getElementById("tagButtons");
  const genreInput = document.getElementById("genreInput");
  const approveBtn = document.getElementById("approveButton");
  const reviewStateEl = document.getElementById("reviewState");
  const footerStateEl = document.getElementById("footerState");
  const searchInput = document.getElementById("searchInput");
  const prevBtn = document.getElementById("previousButton");
  const nextBtn = document.getElementById("nextButton");
  const backupBtn = document.getElementById("exportReviewBackupBtn");
  const restoreInput = document.getElementById("importReviewBackupInput");
  const hotCueGrid = document.getElementById("hotCueGrid");

  let activeTrackId = "track-01";
  let reviews = loadReviews();

  function loadReviews() {
    try {
      return JSON.parse(localStorage.getItem(REVIEW_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function saveReviews() {
    try {
      localStorage.setItem(REVIEW_KEY, JSON.stringify(reviews));
    } catch {}
  }

  function getTrackReview(id) {
    if (!reviews[id]) {
      reviews[id] = {
        energy: null,
        bass: null,
        genre: "",
        stage: "",
        tags: [],
        approved: false,
      };
    }
    return reviews[id];
  }

  function updateStatusUI(rev) {
    if (reviewStateEl) {
      reviewStateEl.textContent = rev.approved ? "APPROVED" : "NEEDS REVIEW";
    }
    if (footerStateEl) {
      footerStateEl.textContent = rev.approved
        ? "CLASSIFICATION: APPROVED"
        : "CLASSIFICATION: NOT YET REVIEWED";
    }
    if (approveBtn) {
      approveBtn.classList.toggle("active", Boolean(rev.approved));
      approveBtn.setAttribute("aria-pressed", String(Boolean(rev.approved)));
    }
  }

  function applyReviewToUI() {
    const rev = getTrackReview(activeTrackId);

    if (energyGroup) {
      energyGroup.querySelectorAll("button").forEach((btn, i) => {
        const val = Number(btn.dataset.value || btn.textContent.trim() || i + 1);
        btn.classList.toggle("active", rev.energy === val);
      });
    }

    if (bassGroup) {
      bassGroup.querySelectorAll("button").forEach((btn, i) => {
        const val = Number(btn.dataset.value || btn.textContent.trim() || i + 1);
        btn.classList.toggle("active", rev.bass === val);
      });
    }

    if (genreInput && document.activeElement !== genreInput) {
      genreInput.value = rev.genre || "";
    }

    if (stageGroup && rev.stage) {
      stageGroup.querySelectorAll("button").forEach((btn) => {
        btn.classList.toggle("active", btn.textContent.trim() === rev.stage);
      });
    }

    if (tagGroup && Array.isArray(rev.tags)) {
      tagGroup.querySelectorAll("button").forEach((btn) => {
        const label = btn.textContent.trim();
        btn.classList.toggle("active", rev.tags.includes(label));
      });
    }

    updateStatusUI(rev);
  }

  energyGroup?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const val = Number(btn.dataset.value || btn.textContent.trim());
    if (val >= 1 && val <= 5) {
      getTrackReview(activeTrackId).energy = val;
      saveReviews();
      updateStatusUI(getTrackReview(activeTrackId));
    }
  });

  bassGroup?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const val = Number(btn.dataset.value || btn.textContent.trim());
    if (val >= 1 && val <= 5) {
      getTrackReview(activeTrackId).bass = val;
      saveReviews();
      updateStatusUI(getTrackReview(activeTrackId));
    }
  });

  stageGroup?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    getTrackReview(activeTrackId).stage = btn.textContent.trim();
    saveReviews();
  });

  tagGroup?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const label = btn.textContent.trim();
    const rev = getTrackReview(activeTrackId);
    const set = new Set(rev.tags || []);
    if (set.has(label)) set.delete(label);
    else set.add(label);
    rev.tags = [...set];
    saveReviews();
  });

  genreInput?.addEventListener("change", () => {
    getTrackReview(activeTrackId).genre = genreInput.value.trim();
    saveReviews();
  });

  approveBtn?.addEventListener("click", () => {
    const rev = getTrackReview(activeTrackId);
    rev.approved = !rev.approved;
    saveReviews();
    updateStatusUI(rev);
  });

  backupBtn?.addEventListener("click", () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      reviews,
      hotCues: JSON.parse(localStorage.getItem(HOT_CUE_KEY) || "{}"),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "grain-delay-catalog-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  restoreInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.reviews) {
        reviews = data.reviews;
        saveReviews();
      }
      if (data.hotCues) {
        localStorage.setItem(HOT_CUE_KEY, JSON.stringify(data.hotCues));
      }
      applyReviewToUI();
    } catch {}
    e.target.value = "";
  });

  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (["INPUT", "TEXTAREA", "SELECT", "DIALOG"].includes(tag)) return;

    if (e.key === "/") {
      e.preventDefault();
      searchInput?.focus();
      return;
    }

    if (e.key === "[") {
      e.preventDefault();
      prevBtn?.click();
      return;
    }

    if (e.key === "]") {
      e.preventDefault();
      nextBtn?.click();
      return;
    }

    if (/^[1-5]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      const targetGroup = e.shiftKey ? bassGroup : energyGroup;
      const btn = targetGroup?.querySelectorAll("button")?.[idx];
      btn?.click();
      return;
    }

    if (/^[a-h]$/i.test(e.key)) {
      const idx = e.key.toUpperCase().charCodeAt(0) - 65;
      const pad = hotCueGrid?.querySelectorAll("button")?.[idx];
      pad?.click();
      return;
    }

    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      if (document.activeElement?.tagName === "BUTTON") return;
      approveBtn?.click();
    }
  });

  if (trackNumEl) {
    const observer = new MutationObserver(() => {
      const slug = (trackNumEl.textContent || "track-01").toLowerCase().replace(/\s+/g, "-");
      if (slug !== activeTrackId) {
        activeTrackId = slug;
        applyReviewToUI();
      }
    });
    observer.observe(trackNumEl, { childList: true, characterData: true, subtree: true });
  }

  applyReviewToUI();
})();
