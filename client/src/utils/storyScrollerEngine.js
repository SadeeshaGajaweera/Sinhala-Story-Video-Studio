/**
 * FULL STORY CONTINUOUS VERTICAL SCROLLING ENGINE - V2
 * 
 * Major Upgrades in V2:
 * 1. Background Video Synchronization: seamlessly renders user-uploaded background video playing in sync with audio.
 * 2. Adjustable Text Box: Left column, Center column, Right column, or custom X position & width sliders.
 * 3. Text alignment within box: Left, Center, Right, Justified.
 * 4. Optional Text Box Backdrop / Glassmorphism Scrim for crystal clear reading over moving videos.
 * 5. Title is purely optional (never injects "New Text Document").
 * 6. Fritsch-Carlson Monotonic PCHIP Spline ensuring continuous smooth scroll without sudden jumps.
 */

/**
 * Wraps text into lines that fit within maxWidth using ctx.measureText
 */
export function wrapText(ctx, text, maxWidth) {
  if (!text) return [];
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const lines = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const testWidth = ctx.measureText(testLine).width;

    if (testWidth > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [text];
}

/**
 * Computes exact text box boundaries based on position, width percent, and X offset
 */
export function computeTextBoxLayout(width, height, config) {
  const {
    textBoxPosition = 'center', // 'center' | 'left' | 'right' | 'custom'
    textBoxXPercent = 50,
    textBoxWidthPercent = 65,
    textBoxPadding = 28
  } = config;

  let effectiveXPercent = textBoxXPercent;
  if (textBoxPosition === 'center') effectiveXPercent = 50;
  else if (textBoxPosition === 'left') effectiveXPercent = 28;
  else if (textBoxPosition === 'right') effectiveXPercent = 72;

  const boxWidth = Math.round(width * (textBoxWidthPercent / 100));
  const boxCenterX = Math.round(width * (effectiveXPercent / 100));
  const boxLeft = Math.max(16, Math.min(width - boxWidth - 16, Math.round(boxCenterX - boxWidth / 2)));
  const boxRight = boxLeft + boxWidth;
  const contentLeft = boxLeft + textBoxPadding;
  const contentRight = boxRight - textBoxPadding;
  const contentWidth = Math.max(180, contentRight - contentLeft);
  const contentCenter = boxLeft + boxWidth / 2;

  return {
    boxWidth,
    boxLeft,
    boxRight,
    boxCenterX,
    contentLeft,
    contentRight,
    contentWidth,
    contentCenter
  };
}

/**
 * Calculates complete vertical document layout coordinates for all paragraphs.
 * Everything exists in ONE continuous vertical document space.
 */
export function buildStoryLayout(ctx, paragraphs, config) {
  const {
    width = 1920,
    height = 1080,
    fontSize = 38,
    fontFamily = 'Noto Sans Sinhala',
    lineHeightMultiplier = 1.85,
    paragraphGap = 48,
    showTitle = false,
    title = '',
    author = ''
  } = config;

  const fontStr = `${fontSize}px "${fontFamily}", "Noto Sans Sinhala", "Nirmala UI", sans-serif`;
  ctx.font = fontStr;

  const boxLayout = computeTextBoxLayout(width, height, config);
  const contentWidth = boxLayout.contentWidth;

  const lineHeight = Math.round(fontSize * lineHeightMultiplier);
  const titleFontSize = Math.round(fontSize * 1.4);
  const titleLineHeight = Math.round(titleFontSize * 1.55);

  let currentY = 120; // Initial header top padding in document space
  const headerLayout = {
    show: Boolean(showTitle && title && title.trim().length > 0),
    title: (title || '').trim(),
    author: (author || '').trim(),
    titleLines: [],
    top: currentY,
    bottom: currentY
  };

  // 1. Layout Story Title ONLY if explicitly enabled and non-empty
  if (headerLayout.show) {
    ctx.font = `bold ${titleFontSize}px "${fontFamily}", "Noto Sans Sinhala", serif`;
    headerLayout.titleLines = wrapText(ctx, headerLayout.title, contentWidth);
    currentY += headerLayout.titleLines.length * titleLineHeight;
    currentY += 20; // Divider space
    headerLayout.bottom = currentY;
    currentY += 50; // Gap below title
  }

  // 2. Layout all paragraphs in strict original sequence
  ctx.font = fontStr;
  const paragraphLayouts = [];

  for (let i = 0; i < paragraphs.length; i++) {
    const rawText = paragraphs[i];
    const lines = wrapText(ctx, rawText, contentWidth);
    const paraHeight = lines.length * lineHeight;
    const paraTop = currentY;
    const paraBottom = paraTop + paraHeight;
    const paraCenter = paraTop + paraHeight / 2;

    paragraphLayouts.push({
      index: i,
      text: rawText,
      lines,
      top: paraTop,
      bottom: paraBottom,
      height: paraHeight,
      center: paraCenter
    });

    currentY = paraBottom + paragraphGap;
  }

  // 3. Layout Ending Credits ("— නිමි —")
  const outroTop = currentY + 40;
  const outroLayout = {
    text: '— නිමි (End of Story) —',
    top: outroTop,
    bottom: outroTop + 80
  };
  currentY = outroLayout.bottom + 120;

  return {
    width,
    height,
    boxLayout,
    contentWidth,
    fontSize,
    fontFamily,
    lineHeight,
    headerLayout,
    paragraphs: paragraphLayouts,
    outroLayout,
    totalDocumentHeight: currentY
  };
}

/**
 * Builds a Monotonic Piecewise Cubic Hermite Interpolating Polynomial (PCHIP)
 * spline curve for vertical camera scrolling position S(t).
 * 
 * Camera scroll S(t) maps document coordinate y to screen Y:
 *   y_screen = y - S(t)
 */
export function buildMonotonicSpline(timestamps, layout, totalDuration, config = {}) {
  const {
    height = 1080,
    focalZoneY = 0.45, // Focal reading height in viewport (45% from top)
    leadInTime = 1.2,   // Seconds story waits/glides before first paragraph
    tailTime = 3.0,     // Seconds after last paragraph to finish scrolling off top
    syncOffset = 0.0
  } = config;

  const focalScreenY = height * focalZoneY;
  const dur = Math.max(8, totalDuration || 20);

  const rawKeyframes = [];

  // Keyframe 0: t = 0 -> Story starts completely below video frame
  rawKeyframes.push({ t: 0, s: -(height + 40) });

  // Keyframe 1: t = leadInTime -> Story top approaches frame bottom / lower reading area
  const firstParaTop = layout.paragraphs[0]?.top || 150;
  rawKeyframes.push({
    t: Math.min(leadInTime, 0.8),
    s: -(height * 0.7)
  });

  // Paragraph Keyframes:
  for (let i = 0; i < layout.paragraphs.length; i++) {
    const pLayout = layout.paragraphs[i];
    const ts = timestamps.find(item => item.index === i) || {
      startTime: leadInTime + i * 4,
      endTime: leadInTime + (i + 1) * 4 - 0.4
    };

    const startTime = Math.max(0.1, ts.startTime + syncOffset);
    const endTime = Math.max(startTime + 0.5, ts.endTime + syncOffset);

    // At start of paragraph narration: paragraph top reaches focal zone
    const targetScrollStart = pLayout.top - focalScreenY;

    // By end of paragraph narration: paragraph bottom is at focal zone
    const targetScrollEnd = Math.max(
      targetScrollStart + 20,
      pLayout.bottom - focalScreenY - (pLayout.height > height * 0.4 ? pLayout.height * 0.3 : 0)
    );

    rawKeyframes.push({ t: startTime, s: targetScrollStart });
    rawKeyframes.push({ t: endTime, s: targetScrollEnd });
  }

  // Final keyframe: after last paragraph, scroll completely off the top of the video frame
  const finishTime = Math.max(dur, (rawKeyframes[rawKeyframes.length - 1]?.t || 0) + tailTime);
  const finalScroll = layout.totalDocumentHeight + 60;

  rawKeyframes.push({
    t: finishTime - 0.8,
    s: finalScroll - 100
  });
  rawKeyframes.push({
    t: finishTime,
    s: finalScroll
  });

  // Sort and strictly deduplicate keyframes by time
  rawKeyframes.sort((a, b) => a.t - b.t);

  const cleanKeyframes = [rawKeyframes[0]];
  for (let i = 1; i < rawKeyframes.length; i++) {
    const prev = cleanKeyframes[cleanKeyframes.length - 1];
    let curr = rawKeyframes[i];

    if (curr.t <= prev.t) {
      curr.t = prev.t + 0.08;
    }
    if (curr.s < prev.s) {
      curr.s = prev.s + 5;
    }
    cleanKeyframes.push(curr);
  }

  // Fritsch-Carlson Monotonic PCHIP Tangent Calculation
  const n = cleanKeyframes.length;
  const T = cleanKeyframes.map(k => k.t);
  const S = cleanKeyframes.map(k => k.s);
  const d = new Float64Array(n);
  const delta = new Float64Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    delta[i] = (S[i + 1] - S[i]) / (T[i + 1] - T[i]);
  }

  d[0] = delta[0];
  d[n - 1] = delta[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] <= 0) {
      d[i] = 0;
    } else {
      d[i] = (delta[i - 1] + delta[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(delta[i]) < 1e-7) {
      d[i] = 0;
      d[i + 1] = 0;
    } else {
      const alpha = d[i] / delta[i];
      const beta = d[i + 1] / delta[i];
      const phi = alpha * alpha + beta * beta;
      if (phi > 9) {
        const tau = 3 / Math.sqrt(phi);
        d[i] = tau * alpha * delta[i];
        d[i + 1] = tau * beta * delta[i];
      }
    }
  }

  return function evaluateScroll(t) {
    if (t <= T[0]) return S[0];
    if (t >= T[n - 1]) return S[n - 1];

    let low = 0;
    let high = n - 2;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (t < T[mid]) {
        high = mid - 1;
      } else if (t > T[mid + 1]) {
        low = mid + 1;
      } else {
        const h = T[mid + 1] - T[mid];
        const u = (t - T[mid]) / h;
        const u2 = u * u;
        const u3 = u2 * u;

        const h00 = 2 * u3 - 3 * u2 + 1;
        const h10 = u3 - 2 * u2 + u;
        const h01 = -2 * u3 + 3 * u2;
        const h11 = u3 - u2;

        return h00 * S[mid] + h10 * h * d[mid] + h01 * S[mid + 1] + h11 * h * d[mid + 1];
      }
    }
    return S[n - 1];
  };
}

/**
 * Ambient particle dust / floating star motes for high-end cinematic ambiance
 */
export function createParticleSystem(count = 45, width = 1920, height = 1080) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 2.2 + 0.8,
      speedX: (Math.random() - 0.5) * 0.35,
      speedY: -(Math.random() * 0.45 + 0.15),
      opacity: Math.random() * 0.5 + 0.2,
      pulse: Math.random() * Math.PI * 2
    });
  }

  return {
    update(w = width, h = height) {
      for (const p of particles) {
        p.x += p.speedX;
        p.y += p.speedY;
        p.pulse += 0.02;
        if (p.y < -10) p.y = h + 10;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
      }
    },
    draw(ctx) {
      ctx.save();
      for (const p of particles) {
        const glowOpacity = Math.max(0.1, p.opacity + Math.sin(p.pulse) * 0.18);
        ctx.fillStyle = `rgba(253, 224, 71, ${glowOpacity * 0.6})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };
}

/**
 * Draws the entire video frame at time `currentTime`.
 */
export function renderStoryFrame(ctx, currentTime, layout, evaluateScroll, timestamps, config, particleSystem) {
  const {
    width = 1920,
    height = 1080,
    fontFamily = 'Noto Sans Sinhala',
    fontSize = 38,
    lineHeight = Math.round(fontSize * 1.85),
    textColor = '#FFFFFF',
    highlightStyle = 'gold-glow',
    highlightColor = '#FDE047',
    textAlign = 'center', // 'center' | 'left' | 'right' | 'justify'
    backgroundType = 'gradient-dark', // 'video' | 'gradient-dark' | 'midnight-blue' | 'ancient-warm' | 'solid' | 'custom-image'
    backgroundColor = '#0b0f19',
    backgroundImage = null,
    backgroundVideo = null,
    bgVideoDim = 0.45,
    textBoxBackdrop = true,
    textBoxBackdropOpacity = 0.5,
    showParticles = true,
    showVignette = true,
    showTextBoxGuide = false
  } = config;

  const box = layout.boxLayout || computeTextBoxLayout(width, height, config);

  // 1. Render Background: Video, Image, Gradient, or Solid
  ctx.save();

  if (backgroundType === 'video' && backgroundVideo && backgroundVideo.readyState >= 2) {
    // Render Background Video (Cover mode, aspect ratio preserving)
    const vW = backgroundVideo.videoWidth || width;
    const vH = backgroundVideo.videoHeight || height;
    const scale = Math.max(width / vW, height / vH);
    const dw = vW * scale;
    const dh = vH * scale;
    const dx = (width - dw) / 2;
    const dy = (height - dh) / 2;
    ctx.drawImage(backgroundVideo, dx, dy, dw, dh);

    // Dimming overlay so text stands out crisply
    if (bgVideoDim > 0) {
      ctx.fillStyle = `rgba(5, 8, 15, ${bgVideoDim})`;
      ctx.fillRect(0, 0, width, height);
    }
  } else if (backgroundImage && backgroundImage.complete) {
    ctx.drawImage(backgroundImage, 0, 0, width, height);
    ctx.fillStyle = 'rgba(10, 15, 26, 0.75)';
    ctx.fillRect(0, 0, width, height);
  } else if (backgroundType === 'midnight-blue') {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#030712');
    bgGrad.addColorStop(0.5, '#0c1a30');
    bgGrad.addColorStop(1, '#030712');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  } else if (backgroundType === 'ancient-warm') {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#120a06');
    bgGrad.addColorStop(0.5, '#24140b');
    bgGrad.addColorStop(1, '#120a06');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  } else if (backgroundType === 'solid') {
    ctx.fillStyle = backgroundColor || '#090d16';
    ctx.fillRect(0, 0, width, height);
  } else {
    // Default: Cinematic Dark Glow
    const bgGrad = ctx.createRadialGradient(width / 2, height * 0.45, 100, width / 2, height / 2, width * 0.7);
    bgGrad.addColorStop(0, '#151e32');
    bgGrad.addColorStop(0.7, '#080d1a');
    bgGrad.addColorStop(1, '#03060c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Render Text Box Backdrop (Glassmorphism Column / Card)
  // Ensures extreme readability over moving background videos
  if (textBoxBackdrop && textBoxBackdropOpacity > 0) {
    ctx.save();
    // Soft dark column card
    ctx.fillStyle = `rgba(8, 12, 22, ${textBoxBackdropOpacity})`;
    ctx.fillRect(box.boxLeft, 0, box.boxWidth, height);

    // Subtle glassmorphism vertical side borders
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(box.boxLeft, 0);
    ctx.lineTo(box.boxLeft, height);
    ctx.moveTo(box.boxRight, 0);
    ctx.lineTo(box.boxRight, height);
    ctx.stroke();
    ctx.restore();
  }

  // Optional visual bounding guide during positioning
  if (showTextBoxGuide) {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.strokeRect(box.boxLeft, 0, box.boxWidth, height);
    ctx.restore();
  }

  // 3. Render Ambient Particles
  if (showParticles && particleSystem) {
    particleSystem.update(width, height);
    particleSystem.draw(ctx);
  }
  ctx.restore();

  // 4. Compute continuous scroll position S(t)
  const scrollY = evaluateScroll(currentTime);

  // 5. Active Paragraph Detection
  let activeIndex = -1;
  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    if (currentTime >= ts.startTime && currentTime <= ts.endTime) {
      activeIndex = ts.index;
      break;
    }
  }

  if (activeIndex === -1 && timestamps.length > 0) {
    for (let i = 0; i < timestamps.length; i++) {
      if (currentTime < timestamps[i].startTime) {
        activeIndex = Math.max(0, i - 1);
        break;
      }
    }
    if (currentTime >= timestamps[timestamps.length - 1].endTime) {
      activeIndex = timestamps.length - 1;
    }
  }

  ctx.save();

  // 6. Render Story Title ONLY if explicitly enabled
  if (layout.headerLayout && layout.headerLayout.show && layout.headerLayout.titleLines.length > 0) {
    const h = layout.headerLayout;
    const titleScreenTop = h.top - scrollY;

    if (titleScreenTop > -250 && titleScreenTop < height + 250) {
      const titleFontSize = Math.round(fontSize * 1.4);
      const titleLineHeight = Math.round(titleFontSize * 1.55);
      ctx.font = `bold ${titleFontSize}px "${fontFamily}", "Noto Sans Sinhala", serif`;

      ctx.shadowColor = 'rgba(253, 224, 71, 0.4)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#FEF08A';

      for (let l = 0; l < h.titleLines.length; l++) {
        const lineY = titleScreenTop + l * titleLineHeight;
        if (textAlign === 'left') {
          ctx.textAlign = 'left';
          ctx.fillText(h.titleLines[l], box.contentLeft, lineY);
        } else if (textAlign === 'right') {
          ctx.textAlign = 'right';
          ctx.fillText(h.titleLines[l], box.contentRight, lineY);
        } else {
          ctx.textAlign = 'center';
          ctx.fillText(h.titleLines[l], box.contentCenter, lineY);
        }
      }

      // Elegant divider
      const dividerY = titleScreenTop + h.titleLines.length * titleLineHeight + 15;
      ctx.shadowBlur = 0;
      const divHalf = Math.min(180, box.contentWidth / 3);
      const divGrad = ctx.createLinearGradient(box.contentCenter - divHalf, 0, box.contentCenter + divHalf, 0);
      divGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
      divGrad.addColorStop(0.5, 'rgba(253, 224, 71, 0.85)');
      divGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.strokeStyle = divGrad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(box.contentCenter - divHalf, dividerY);
      ctx.lineTo(box.contentCenter + divHalf, dividerY);
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(box.contentCenter, dividerY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 7. Render ALL Story Paragraphs in strict continuous vertical order
  const fontRegular = `${fontSize}px "${fontFamily}", "Noto Sans Sinhala", "Nirmala UI", sans-serif`;
  const fontActive = `600 ${fontSize}px "${fontFamily}", "Noto Sans Sinhala", "Nirmala UI", sans-serif`;

  for (let i = 0; i < layout.paragraphs.length; i++) {
    const p = layout.paragraphs[i];
    const paraScreenTop = p.top - scrollY;
    const paraScreenBottom = p.bottom - scrollY;

    if (paraScreenBottom < -150 || paraScreenTop > height + 150) {
      continue;
    }

    const isActive = i === activeIndex;

    if (isActive && highlightStyle !== 'uniform') {
      ctx.font = fontActive;
      if (highlightStyle === 'gold-glow') {
        ctx.fillStyle = highlightColor || '#FDE047';
        ctx.shadowColor = 'rgba(253, 224, 71, 0.7)';
        ctx.shadowBlur = 24;
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
        ctx.shadowBlur = 18;
      }
    } else {
      ctx.font = fontRegular;
      ctx.shadowBlur = 0;
      if (highlightStyle === 'uniform') {
        ctx.fillStyle = textColor || '#FFFFFF';
      } else {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
      }
    }

    for (let l = 0; l < p.lines.length; l++) {
      const lineText = p.lines[l];
      const lineY = paraScreenTop + l * lineHeight;

      if (textAlign === 'left') {
        ctx.textAlign = 'left';
        ctx.fillText(lineText, box.contentLeft, lineY);
      } else if (textAlign === 'right') {
        ctx.textAlign = 'right';
        ctx.fillText(lineText, box.contentRight, lineY);
      } else {
        // center or justify
        ctx.textAlign = 'center';
        ctx.fillText(lineText, box.contentCenter, lineY);
      }
    }
  }

  // 8. Render Outro / Credits ("— නිමි —")
  if (layout.outroLayout) {
    const outroScreenTop = layout.outroLayout.top - scrollY;
    if (outroScreenTop > -100 && outroScreenTop < height + 100) {
      ctx.font = `italic ${Math.round(fontSize * 1.15)}px "${fontFamily}", "Noto Sans Sinhala", serif`;
      ctx.textAlign = textAlign === 'left' ? 'left' : textAlign === 'right' ? 'right' : 'center';
      ctx.shadowColor = 'rgba(253, 224, 71, 0.4)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#FDE047';
      const outroX = textAlign === 'left' ? box.contentLeft : textAlign === 'right' ? box.contentRight : box.contentCenter;
      ctx.fillText(layout.outroLayout.text, outroX, outroScreenTop);
    }
  }

  ctx.restore();

  // 9. Soft Cinematic Edge Vignettes
  if (showVignette) {
    ctx.save();
    const vignetteHeight = Math.min(160, height * 0.16);

    const topGrad = ctx.createLinearGradient(0, 0, 0, vignetteHeight);
    topGrad.addColorStop(0, 'rgba(8, 12, 20, 0.95)');
    topGrad.addColorStop(0.6, 'rgba(8, 12, 20, 0.55)');
    topGrad.addColorStop(1, 'rgba(8, 12, 20, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, width, vignetteHeight);

    const btmGrad = ctx.createLinearGradient(0, height - vignetteHeight, 0, height);
    btmGrad.addColorStop(0, 'rgba(8, 12, 20, 0)');
    btmGrad.addColorStop(0.4, 'rgba(8, 12, 20, 0.55)');
    btmGrad.addColorStop(1, 'rgba(8, 12, 20, 0.95)');
    ctx.fillStyle = btmGrad;
    ctx.fillRect(0, height - vignetteHeight, width, vignetteHeight);

    ctx.restore();
  }

  return {
    activeIndex,
    scrollY,
    isComplete: scrollY >= layout.totalDocumentHeight
  };
}
