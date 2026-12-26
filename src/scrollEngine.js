export class MascotScrollEngine {
  constructor(videoElementId, threeUniverse, diyaVideoId = 'diya-bg-video') {
    this.video = document.getElementById(videoElementId);
    this.diyaVideo = document.getElementById(diyaVideoId);
    this.three = threeUniverse;
    this.duration = 14.92;
    this.targetTime = 0;
    this.currentTime = 0;
    this.lerpSpeed = 0.12;
    this.isReady = false;

    // Diya Video HyperFrames Frame-by-Frame Scrub State
    this.diyaDuration = 3.33;
    this.diyaTargetTime = 0;
    this.diyaCurrentTime = 0;
    this.diyaReady = false;
    this.diyaLerpSpeed = 0.15;

    this.stageCards = document.querySelectorAll('[data-stage]');
    this.progressBar = document.getElementById('scroll-progress-fill');
    this.outroSection = document.getElementById('diya-outro');

    // Cache last written opacity values to avoid redundant style recalculations
    this.lastVideoOpacity = '';
    this.lastDiyaOpacity = '';
    this.lastThreeOpacity = '';
    this.scrollTicking = false;

    this.initVideo();
    this.initDiyaVideo();
    this.bindScroll();
    this.onScroll();
    this.renderLoop = this.renderLoop.bind(this);
    requestAnimationFrame(this.renderLoop);
  }

  initDiyaVideo() {
    if (!this.diyaVideo) return;
    this.diyaVideo.muted = true;
    this.diyaVideo.playsInline = true;

    const onMeta = () => {
      this.diyaDuration = this.diyaVideo.duration || 3.33;
      this.diyaReady = true;
      this.onScroll();
    };

    this.diyaVideo.addEventListener('loadedmetadata', onMeta);
    this.diyaVideo.addEventListener('loadeddata', onMeta);
    this.diyaVideo.addEventListener('canplay', onMeta);
    this.diyaVideo.addEventListener('canplaythrough', onMeta);
    this.diyaVideo.addEventListener('seeked', () => {
      // Seek completed
    });

    if (this.diyaVideo.readyState >= 1) {
      onMeta();
    }
    try {
      this.diyaVideo.load();
    } catch (e) {}
  }

  initVideo() {
    if (!this.video) return;

    this.video.muted = true;
    this.video.playsInline = true;

    const onMeta = () => {
      this.duration = this.video.duration || 14.92;
      this.isReady = true;
      this.onScroll();
    };

    this.video.addEventListener('loadedmetadata', onMeta);
    this.video.addEventListener('loadeddata', onMeta);
    this.video.addEventListener('canplay', onMeta);
    this.video.addEventListener('canplaythrough', onMeta);
    this.video.addEventListener('seeked', () => {
      // Seek completed
    });

    if (this.video.readyState >= 1) {
      onMeta();
    }
    try {
      this.video.load();
      // Prime decoder pipeline with silent micro-play to warm up GPU hardware decoder
      const playPromise = this.video.play();
      if (playPromise !== undefined) {
        playPromise.then(() => {
          this.video.pause();
          this.isReady = true;
          this.onScroll();
        }).catch(() => {
          // Autoplay policy prevented playback, metadata still active
          this.isReady = true;
        });
      }
    } catch (e) {}
  }

  bindScroll() {
    const requestUpdate = () => {
      if (!this.scrollTicking) {
        this.scrollTicking = true;
        requestAnimationFrame(() => {
          this.onScroll();
          this.scrollTicking = false;
        });
      }
    };
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate, { passive: true });
  }

  setOpacity(el, value, key) {
    if (!el) return;
    if (this[key] !== value) {
      el.style.opacity = value;
      this[key] = value;
    }
  }

  onScroll() {
    const scrollY = window.scrollY || window.pageYOffset;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const progress = Math.max(0, Math.min(1, maxScroll > 0 ? scrollY / maxScroll : 0));

    // Update progress bar
    if (this.progressBar) {
      this.progressBar.style.width = `${progress * 100}%`;
    }

    // Choreographed video timeline mapped directly to 50/50 frame section layouts:
    // 0.00 - 0.18 (Hero): 0.0s -> 3.5s (3D Logo at center, mascot pops forward and jumps)
    // 0.18 - 0.24 (Walking left): 3.5s -> 6.5s (Mascot walks to frame left)
    // 0.24 - 0.78 (#curriculum, #staar, #grades - ALL ON RIGHT HALF OF FRAME): 6.5s -> 12.8s (Mascot stays at frame LEFT pointing and presenting RIGHT)
    // 0.78 - 1.00 (Reviews, Schedule, FAQ, Footer): 12.8s -> 14.8s (Warm welcoming posture)
    if (this.video) {
      if (progress < 0.18) {
        const p = progress / 0.18;
        this.targetTime = p * 3.5;
      } else if (progress < 0.24) {
        const p = (progress - 0.18) / 0.06;
        this.targetTime = 3.5 + p * 3.0; // 3.5s to 6.5s (walks to left)
      } else if (progress < 0.78) {
        const p = (progress - 0.24) / 0.54;
        this.targetTime = 6.5 + p * 6.3; // 6.5s to 12.8s (STAYS AT FRAME LEFT, presenting right)
      } else {
        const p = Math.min(1, (progress - 0.78) / 0.22);
        this.targetTime = 12.8 + p * 2.0; // 12.8s to 14.8s (warm resting pose)
      }
    } else {
      this.targetTime = progress * this.duration;
    }

    // Update Three.js scroll progress
    if (this.three) {
      this.three.updateScroll(progress);
    }

    // Update active story stages based on scroll progress
    this.updateStages(progress);

    // Seamless background transition & exact frame-by-frame scrub for Diya
    const outroSection = this.outroSection || document.getElementById('diya-outro');
    if (outroSection && this.diyaVideo) {
      const rect = outroSection.getBoundingClientRect();
      const windowHeight = window.innerHeight;

      // When the outro approaches the viewport
      if (rect.top < windowHeight * 0.9) {
        const totalDistance = outroSection.offsetHeight + windowHeight;
        const currentDistance = windowHeight * 0.9 - rect.top;
        const outroProgress = Math.max(0, Math.min(1, currentDistance / totalDistance));

        // Smooth dissolve: mascot video fades out, diya video fades in
        const blend = Math.max(0, Math.min(1, outroProgress / 0.25));
        this.setOpacity(this.video, (1 - blend).toFixed(2), 'lastVideoOpacity');
        this.setOpacity(this.diyaVideo, blend.toFixed(2), 'lastDiyaOpacity');

        if (this.three && this.three.renderer) {
          this.setOpacity(this.three.renderer.domElement, (1 - blend * 0.7).toFixed(2), 'lastThreeOpacity');
        }

        this.diyaTargetTime = outroProgress * this.diyaDuration;
      } else {
        this.setOpacity(this.video, '1', 'lastVideoOpacity');
        this.setOpacity(this.diyaVideo, '0', 'lastDiyaOpacity');
        if (this.three && this.three.renderer) {
          this.setOpacity(this.three.renderer.domElement, '1', 'lastThreeOpacity');
        }
        this.diyaTargetTime = 0;
      }
    } else {
      this.setOpacity(this.video, '1', 'lastVideoOpacity');
    }
  }

  updateStages(progress) {
    // Toggle active classes on floating stage cue cards
    this.stageCards.forEach((card) => {
      const start = parseFloat(card.getAttribute('data-start') || '0');
      const end = parseFloat(card.getAttribute('data-end') || '1');

      if (progress >= start && progress <= end) {
        card.classList.add('is-active');
      } else {
        card.classList.remove('is-active');
      }
    });
  }

  renderLoop() {
    // Smooth dampening interpolation for mascot video currentTime
    // Uses exact currentTime with a ~30fps (0.033s) frame threshold to avoid choking the decoder
    if (this.video && this.isReady) {
      const diff = this.targetTime - this.currentTime;
      if (Math.abs(diff) > 0.01) {
        this.currentTime += diff * this.lerpSpeed;
        const clamped = Math.max(0, Math.min(this.duration - 0.04, this.currentTime));
        if (!this.video.seeking && Math.abs(this.video.currentTime - clamped) > 0.033) {
          try {
            this.video.currentTime = clamped;
          } catch (e) {}
        }
      }
    }

    // Smooth dampening interpolation for Diya video currentTime
    if (this.diyaVideo && this.diyaReady && this.lastDiyaOpacity !== '0' && this.lastDiyaOpacity !== '') {
      const diff = this.diyaTargetTime - this.diyaCurrentTime;
      if (Math.abs(diff) > 0.01) {
        this.diyaCurrentTime += diff * this.diyaLerpSpeed;
        const clamped = Math.max(0, Math.min(this.diyaDuration - 0.03, this.diyaCurrentTime));
        if (!this.diyaVideo.seeking && Math.abs(this.diyaVideo.currentTime - clamped) > 0.033) {
          try {
            this.diyaVideo.currentTime = clamped;
          } catch (e) {}
        }
      }
    }

    requestAnimationFrame(this.renderLoop);
  }
}
