import { useEffect, useState } from 'react';
import { saveManager, type TimelapseFrame } from '../storage/SaveManager';
import { useGameStore } from '../store/useGameStore';
import { PixelIcon } from './PixelIcons';
import { PixelButton, PixelPanel } from './PixelUI';
import { TEXTS } from './i18n';

export function TimelapseModal() {
  const lang = useGameStore((s) => s.lang);
  const timelapseOpen = useGameStore((s) => s.timelapseOpen);
  const setTimelapseOpen = useGameStore((s) => s.setTimelapseOpen);

  const [frames, setFrames] = useState<TimelapseFrame[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [loading, setLoading] = useState(false);

  const t = TEXTS[lang];

  useEffect(() => {
    if (!timelapseOpen) return;
    let cancelled = false;
    setLoading(true);
    void saveManager.getTimelapseFrames().then((list) => {
      if (cancelled) return;
      setFrames(list);
      setIndex(0);
      setPlaying(list.length > 1);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [timelapseOpen]);

  useEffect(() => {
    if (!timelapseOpen || !playing || frames.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % frames.length);
    }, 150);
    return () => window.clearInterval(timer);
  }, [timelapseOpen, playing, frames.length]);

  if (!timelapseOpen) return null;

  const currentFrame = frames[index];

  return (
    <div className="timelapse-backdrop" onClick={() => setTimelapseOpen(false)}>
      <div className="timelapse-modal-wrap" onClick={(e) => e.stopPropagation()}>
        <PixelPanel className="timelapse-modal">
          <div className="panel-header">
            <span className="panel-header-title">
              <PixelIcon name="film" size={14} />
              <span>{t.timelapseTitle}</span>
            </span>
            <PixelButton className="close-btn" onClick={() => setTimelapseOpen(false)}>
              <PixelIcon name="cross" size={10} />
            </PixelButton>
          </div>

          <div className="timelapse-stage">
            {loading ? (
              <div className="timelapse-empty">...</div>
            ) : currentFrame ? (
              <img
                src={currentFrame.dataUrl}
                alt={currentFrame.dayLabel}
                className="timelapse-img"
              />
            ) : (
              <div className="timelapse-empty">{t.timelapseEmpty}</div>
            )}
          </div>

          <div className="timelapse-controls">
            <span className="timelapse-day-label">
              {currentFrame ? currentFrame.dayLabel : `${t.day} 0`}
              {frames.length > 0 ? ` (${index + 1}/${frames.length})` : ''}
            </span>
            <div className="timelapse-btns">
              <PixelButton
                disabled={frames.length <= 1}
                onClick={() => setPlaying((p) => !p)}
              >
                <PixelIcon name={playing ? 'pause' : 'play'} size={12} />
                <span>{playing ? t.pause : t.play}</span>
              </PixelButton>
              <PixelButton onClick={() => setTimelapseOpen(false)}>{t.close}</PixelButton>
            </div>
          </div>
        </PixelPanel>
      </div>
    </div>
  );
}
