import { landscapes } from './scenery';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { GameAudio } from './audio';
import { Board, type BoardControls } from './board';
import { chapterFocus } from './campaign';
import styles from './seed-sling.module.css';
import { useFullscreen } from './use-fullscreen';
import { Icon } from './ui-icon';
import { chapters, levels as webLevels, phoneLevels, LEVELS_PER_CHAPTER, type Ammo } from './levels';
import { englishChapters, englishFocus, englishLessons, type Language } from './language';
import type { Round } from './physics';
import {
  clearProgress, firstUnfinishedLevel, isCampaignComplete, isCampaignPerfect, isChapterUnlocked, isLevelUnlocked, loadAllUnlocked, loadProgress, saveAllUnlocked, saveProgress, type Progress,
} from './progress';


const soundPreference = 'seed-sling:sound';
const UNLOCK_MENU_TAPS = 5;
type Panel = 'start' | 'overwrite' | 'map' | 'help' | 'settings' | 'reward';

export default function SeedSling({ icon, standalone = false }: {
  icon: string;
  standalone?: boolean;
}) {
  const [language, setLanguage] = useState<Language>('system');
  const [systemLanguage, setSystemLanguage] = useState('zh');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('seed-sling:language');
      if (saved === 'zh' || saved === 'en') setLanguage(saved);
    } catch {}
    const sync = () => setSystemLanguage(navigator.language);
    sync();
    window.addEventListener('languagechange', sync);
    return () => window.removeEventListener('languagechange', sync);
  }, []);
  const chinese = language === 'system' ? /^zh(?:-|$)/i.test(systemLanguage) : language === 'zh';
  const t = (zh: string, en: string) => chinese ? zh : en;
  const panelTitles = { map: t('关卡地图', 'Map'), help: t('玩法说明', 'How to Play'), settings: t('设置', 'Settings') };
  const ammoNames: Record<Ammo, string> = { seed: t('弹跳种', 'Bouncy Seed'), wing: t('疾风种', 'Gust Seed'), stone: t('岩壳种', 'Stone Seed'), burst: t('爆芽种', 'Blast Seed') };
  function changeLanguage(value: Language) {
    setLanguage(value);
    try { localStorage.setItem('seed-sling:language', value); } catch {}
  }
  const levels = standalone ? phoneLevels : webLevels;
  const [id, setId] = useState(1);
  const [reset, setReset] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [progress, setProgress] = useState<Progress>({});
  const [overwriteFailed, setOverwriteFailed] = useState(false);
  const [allUnlocked, setAllUnlocked] = useState(false);
  const [levelBadgeTaps, setLevelBadgeTaps] = useState(0);
  const [entered, setEntered] = useState(false);
  const [panel, setPanel] = useState<Panel | null>('start');
  const [portrait, setPortrait] = useState(() => standalone && typeof window !== 'undefined' && window.matchMedia('(orientation: portrait)').matches);
  const [chapterTab, setChapterTab] = useState(0);
  const [boost, setBoost] = useState(0);
  const [audio] = useState(() => new GameAudio(standalone));
  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (!standalone) return audio.enabled;
    try {
      return localStorage.getItem(soundPreference) !== 'off';
    } catch {
      return true;
    }
  });
  const fullscreen = useFullscreen();
  const expanded = fullscreen.active || fullscreen.focused;
  const board = useRef<BoardControls>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const rewardShown = useRef(false);
  const level = levels[id - 1];
  const campaignComplete = isCampaignComplete(progress);
  const rewardEarned = isCampaignPerfect(progress);
  const maxStars = levels.length * 3;
  const canContinue = entered || Object.keys(progress).length > 0;
  const theme = chapters[level.chapter];
  const totalStars = Object.values(progress).reduce((sum, result) => sum + result.stars, 0);
  const phase = round?.phase ?? 'ready';
  const spent = round?.spent ?? [];
  const ammoRemaining = level.ammo.length - spent.length;
  const selected = round?.selected ?? 0;
  const [helpFromSettings, setHelpFromSettings] = useState(false);
  const nextChapter = id < levels.length && id % LEVELS_PER_CHAPTER === 0 ? chapters[level.chapter + 1] : null;
  const chapterLevels = levels.slice(chapterTab * LEVELS_PER_CHAPTER, (chapterTab + 1) * LEVELS_PER_CHAPTER);
  const clearedInChapter = chapterLevels.filter(entry => progress[entry.id]).length;

  useEffect(() => {
    if (!standalone) return;
    const media = window.matchMedia('(orientation: portrait)');
    const update = () => setPortrait(media.matches);
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, [standalone]);

  useEffect(() => {
    const saved = loadProgress();
    rewardShown.current = isCampaignPerfect(saved);
    setProgress(saved);
    setId(firstUnfinishedLevel(saved));
    setAllUnlocked(loadAllUnlocked());
    const syncAudioVisibility = () => audio.setForeground(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', syncAudioVisibility);
    syncAudioVisibility();
    return () => {
      document.removeEventListener('visibilitychange', syncAudioVisibility);
      audio.dispose();
    };
  }, [audio]);

  const onRound = useCallback((current: Round) => {
    setRound(current);
    if (current.phase === 'won') {
      const saved = saveProgress(id, current);
      setProgress(previous => {
        const old = previous[id];
        return {
          ...previous,
          ...saved,
          [id]: {
            stars: Math.max(old?.stars ?? 0, saved[id].stars),
            score: Math.max(old?.score ?? 0, saved[id].score),
          },
        };
      });
    }
  }, [id]);

  useEffect(() => {
    if (phase !== 'won' || !rewardEarned || rewardShown.current) return;
    rewardShown.current = true;
    setPanel('reward');
    audio.play('celebrate');
  }, [audio, rewardEarned, phase]);

  useEffect(() => {
    if (!panel || portrait) return;
    const element = dialog.current!;
    pressedBackdrop.current = false;
    element.showModal();
    return () => {
      if (element.open) element.close();
    };
  }, [panel, portrait]);


  function choose(next: number, keepPanel = false) {
    if (!isLevelUnlocked(next, progress, allUnlocked)) return;
    setRound(null);
    setId(next);
    setReset(value => value + 1);
    if (!keepPanel) setPanel(null);
    audio.setChapter(levels[next - 1].chapter);
    audio.resume();
  }

  function setSound(enabled: boolean, chapter = level.chapter) {
    audio.setChapter(chapter);
    audio.setEnabled(enabled);
    setSoundEnabled(enabled);
  }

  function toggleSound() {
    const enabled = !soundEnabled;
    setSound(enabled);
    if (standalone) {
      try {
        localStorage.setItem(soundPreference, enabled ? 'on' : 'off');
      } catch {
        // Keep the current session's setting when storage is unavailable.
      }
    }
  }

  function enter() {
    setEntered(true);
    setSound(standalone ? soundEnabled : true);
    setPanel(null);
  }

  function startNewGame() {
    if (!clearProgress() && canContinue) {
      setOverwriteFailed(true);
      return;
    }
    rewardShown.current = false;
    setProgress({});
    setAllUnlocked(false);
    setLevelBadgeTaps(0);
    setEntered(true);
    choose(1);
    setSound(standalone ? soundEnabled : true, levels[0].chapter);
  }

  function showReward() {
    if (soundEnabled) {
      if (!audio.enabled) setSound(true);
      void audio.resume()?.then(() => audio.play('celebrate'));
    }
    setPanel('reward');
  }

  function showMap() {
    setChapterTab(level.chapter);
    setPanel('map');
  }

  function toggleAllUnlocked() {
    const enabled = !allUnlocked;
    saveAllUnlocked(enabled);
    setAllUnlocked(enabled);
    if (!enabled && !isLevelUnlocked(id, progress)) {
      choose(firstUnfinishedLevel(progress), true);
    }
  }

  const chapterName = (index: number) => t(chapters[index].name, englishChapters[index]);
  const levelLabel = (id: number) => t(`第 ${id} 关`, `Level ${id}`);
  const missionName = (entry: typeof level) => t(entry.name, levelLabel(entry.id));

  return <main lang={chinese ? "zh" : "en"} className={standalone ? `${styles.gameShell} ${styles.appShell}` : styles.gameShell}
    onContextMenu={event => event.preventDefault()}
    data-focused={fullscreen.focused} style={{ '--chapter': theme.color } as CSSProperties}>
    <header className={styles.masthead} inert={portrait}>
      {!standalone && <div className={styles.brand}>
        <img src={icon} width="49" height="49" alt="" />
        <div><h1>{t('种子突击队', 'Seed Sling')}</h1><p>SEED SLING</p></div>
      </div>}
      <div className={styles.toolbar}>
        {standalone && <button type="button" className={styles.iconButton} aria-label={t('重玩本关', 'Restart Level')}
          onClick={() => choose(id)}><Icon name="retry" /></button>}
        {!standalone && <>
          <button type="button" className={styles.iconButton} aria-label={expanded ? t('退出全屏', 'Exit Fullscreen') : t('进入全屏', 'Fullscreen')}
            aria-pressed={expanded} onClick={fullscreen.toggle}><Icon name={expanded ? 'minimize' : 'maximize'} /></button>
          <button type="button" className={styles.iconButton} aria-label={soundEnabled ? t('静音', 'Mute') : t('开启声音', 'Enable Sound')}
            onClick={toggleSound}><Icon name={soundEnabled ? 'sound' : 'mute'} /></button>
        </>}
        <button type="button" className={standalone ? styles.iconButton : styles.mapButton} aria-label={t('关卡地图', 'Map')} aria-haspopup="dialog" onClick={showMap}>
          <Icon name="map" />{!standalone && <span>{t('关卡地图', 'Map')}</span>}
        </button>
        <button type="button" className={styles.iconButton} aria-label={t('设置', 'Settings')} aria-haspopup="dialog"
          onClick={() => setPanel('settings')}><Icon name="settings" /></button>
        <button type="button" className={styles.iconButton} aria-label={t('返回首屏', 'Back to Title')}
          onClick={() => setPanel('start')}><Icon name="exit" /></button>
      </div>
    </header>

    <section aria-label={t('弹弓战场', 'Slingshot Arena')} inert={portrait}>
      <div className={styles.mission}>
        <div className={styles.missionTitle}>
          <button type="button" className={styles.levelNumber} aria-label={levelLabel(id)}
            onClick={() => setLevelBadgeTaps(count => Math.min(count + 1, UNLOCK_MENU_TAPS))}>
            {String(id).padStart(2, '0')}
          </button>
          {!standalone && <div><p>{chapterName(level.chapter)}</p><h2>{missionName(level)}</h2></div>}
          {standalone && <h2>{missionName(level)}</h2>}
        </div>
        <div className={styles.stats} aria-live="polite">
          <span className={styles.stat}><Icon name="target" /> <span>{t('目标', 'Targets')}</span> <strong>{round?.remaining ?? level.targets.length}</strong></span>
          <span className={styles.stat}><span>{t('得分', 'Score')}</span> <strong>{(round?.score ?? 0).toLocaleString(chinese ? 'zh-CN' : 'en-US')}</strong></span>
          {!standalone && <button type="button" className={styles.iconButton} onClick={() => choose(id)} aria-label={t('重玩本关', 'Restart Level')}><Icon name="retry" /></button>}
        </div>
      </div>

      <div className={styles.stage}>
        <Board ref={board} key={`${id}:${reset}`} level={level} audio={audio} onRound={onRound} boostSignal={boost}
          label={t('游戏场地。疾风种飞行时可点按场地冲刺。方向键瞄准，空格发射或冲刺，Esc 取消瞄准。', 'Arena. Tap to boost a Gust Seed in flight. Use arrow keys to aim, Space to fire or boost, and Esc to cancel.')}
          paused={panel !== null || portrait} standalone={standalone} goldTrail={rewardEarned} />
        {round?.boost && (standalone ? <div className={styles.flightHint} role="status">
          <Icon name="bolt" /> {t('轻点战场，冲刺！', 'Tap the arena to boost!')}
        </div> : <span className={styles.touchBoostHint}>{t('轻点战场冲刺', 'Tap the arena to boost')}</span>)}
        {phase === 'ready' && spent.length === 0 && level.lesson && <div className={styles.aimLabel}>{t(level.lesson, englishLessons[level.lesson] ?? "Aim and fire.")}</div>}
        {round && phase === 'flying' && round.combo > 1 && !round.boost &&
          <div key={round.combo} className={styles.comboCallout}>{round.combo >= 4 ? t("连锁爆发", "Chain rampage") : t("连锁反应", "Chain reaction")} <strong>×{round.combo}</strong></div>}
        {round && (phase === 'won' || phase === 'lost') && <div className={styles.resultLayer}>
          <div className={styles.result} role="status">
            {phase === 'won' && <div className={styles.resultStars} aria-label={`${round.stars} ${t("星", "stars")}`}>{'★'.repeat(round.stars)}<span>{'★'.repeat(3 - round.stars)}</span></div>}
            <h3>{phase === 'won' ? campaignComplete ? t('全部关卡完成！', 'All levels complete!') : t('任务完成！', 'Level complete!') : t('种子用完了', 'Out of seeds')}</h3>
            <p>{phase === 'won' ? `${round.score.toLocaleString(chinese ? 'zh-CN' : 'en-US')} ${t('分', 'points')}` : t(`还有 ${round.remaining} 个巡逻机`, `${round.remaining} drones left`)}</p>
            {phase === 'won' && nextChapter && !allUnlocked && <p className={styles.resultNote}>{t('地图解锁', 'Map unlocked')} · {chapterName(level.chapter + 1)}</p>}
            {phase === 'won' && round.spent.length === 1 && level.targets.length > 1 && <p className={styles.resultNote}>{t('一发清场！', 'One-shot clear!')}</p>}
            {phase === 'won' && round.bestCombo > 1 && <p className={styles.resultNote}>{t('最高连锁', 'Best chain')} ×{round.bestCombo}</p>}
            <div className={styles.resultActions}>
              <button className={styles.secondary} onClick={() => choose(id)}><Icon name="retry" /> {t('再玩一次', 'Play Again')}</button>
              {phase === 'won' && <button className={styles.primary} onClick={() => rewardEarned ? showReward() : id < levels.length ? choose(id + 1) : showMap()}>
                {rewardEarned ? t('查看奖励', 'View Reward') : nextChapter ? t(`进入${chapterName(level.chapter + 1)}`, `Enter ${chapterName(level.chapter + 1)}`) : id === levels.length ? t('关卡地图', 'Map') : t('下一关', 'Next Level')}
              </button>}
            </div>
          </div>
        </div>}
      </div>

      <div className={styles.bottomControls}>
        <div className={styles.loadout}>
          <div className={styles.ammoList} role="group" aria-label={t(`种子库存，剩余 ${ammoRemaining} 颗`, `Seeds remaining: ${ammoRemaining}`)}>
            {level.ammo.map((type, index) => {
              const used = spent.includes(index);
              const loaded = phase === 'ready' && selected === index;
              const label = t(`${ammoNames[type]}，第 ${index + 1} 颗${used ? '，已使用' : ''}`, `${ammoNames[type]}, seed ${index + 1}${used ? ', used' : ''}`);
              return (
                <button
                  key={index}
                  type="button"
                  className={[styles.ammoChip, styles[type], used && styles.used, loaded && styles.loaded].filter(Boolean).join(' ')}
                  aria-label={label}
                  aria-pressed={loaded}
                  disabled={used || phase !== 'ready'}
                  title={label}
                  onClick={() => board.current?.selectAmmo(index)}
                ><i /></button>
              );
            })}
            {!standalone && <span className={styles.ammoCount}>{ammoRemaining} / {level.ammo.length}</span>}
          </div>
          {!standalone && round?.boost && <button className={styles.boostButton} aria-label={t('冲刺', 'Boost')} onClick={() => setBoost(value => value + 1)}><Icon name="bolt" /> <span>{t('冲刺', 'Boost')}</span></button>}
          {!round?.boost && !standalone &&
            <span className={styles.ammoCaption}>{phase === 'flying' ? t('种子飞行中', 'Seed in flight') : phase === 'ready' ? ammoNames[level.ammo[selected]] : ''}</span>}
        </div>
      </div>
    </section>

    {!standalone && <footer className={styles.footer}>
      <button className={styles.helpButton} aria-label={t('玩法说明', 'How to Play')} onClick={() => { setHelpFromSettings(panel === 'settings'); setPanel('help'); }}><Icon name="help" /> {t('玩法说明', 'How to Play')}</button>
      <span><b>★</b> {totalStars} / {levels.length * 3} {t('星', 'stars')}</span>
    </footer>}

    {portrait && <div className={styles.rotateNotice} role="status">
      <h2>{t('请横屏游玩', 'Play in landscape')}</h2>
      <p>{t('横转设备，或拉宽窗口后继续。', 'Rotate your device or widen the window to continue.')}</p>
    </div>}

    {panel && !portrait && <dialog ref={dialog} className={`${styles.dialog} ${(panel === 'start' || panel === 'overwrite' || panel === 'reward') ? styles.entryDialog : panel === 'settings' ? styles.settingsDialog : ''}`}
      aria-labelledby="seed-sling-dialog-title"
      onCancel={event => {
        event.preventDefault();
        if (panel !== 'start') setPanel(panel === 'overwrite' || panel === 'reward' ? 'start' : null);
      }}
      onPointerDown={event => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={event => {
        if (panel !== 'start' && pressedBackdrop.current && event.target === event.currentTarget) {
          setPanel(panel === 'overwrite' || panel === 'reward' ? 'start' : null);
        }
        pressedBackdrop.current = false;
      }}>
      {panel === 'start' ? <div className={styles.entry}>
        <div className={styles.titleLockup}>
          <img src={icon} width="44" height="44" alt="" />
          <h2 id="seed-sling-dialog-title" className={styles.entryTitle}>{t('种子突击队', 'Seed Sling')}</h2>
        </div>
        <div className={styles.entryMenu}>
          {canContinue && <p className={styles.entryProgress}>{chapterName(level.chapter)} <span aria-hidden="true">·</span> {levelLabel(id)}</p>}
          <button type="button" className={styles.entryPrimary} autoFocus onClick={canContinue ? enter : startNewGame}>
            {canContinue ? t('继续游戏', 'Continue') : t('开始新游戏', 'New Game')}
            {canContinue ? <span className={styles.entryArrow} aria-hidden="true">→</span> : <Icon name="sprout" />}
          </button>
          {canContinue && <button type="button" className={styles.entrySecondary} onClick={() => {
            setOverwriteFailed(false);
            setPanel('overwrite');
          }}>{t('开始新游戏', 'New Game')} <Icon name="retry" /></button>}
          {rewardEarned && <button type="button" className={styles.entrySecondary} onClick={() => showReward()}>
            {t('极光勋章', 'Aurora Medal')} <Icon name="medal" />
          </button>}
        </div>
      </div> : panel === 'reward' ? <div className={styles.reward} style={{ '--reward-sky': `url(${landscapes[landscapes.length - 1]})` } as CSSProperties}>
        <div className={styles.rewardArt} aria-hidden="true">
          <div className={styles.rewardSweep} />
          <div className={styles.rewardOrbit} />
          <div className={styles.rewardBurst} />
          <div className={styles.rewardSparks}><span>✦</span><span>✧</span><span>✦</span><span>✧</span><span>✦</span><span>✧</span></div>
          <div className={styles.rewardMedal}><img src={icon} alt="" /></div>
        </div>
        <div className={styles.rewardContent}>
          <p className={styles.rewardStars}><span aria-hidden="true">★</span> {maxStars} <small>/ {maxStars}</small></p>
          <h2 id="seed-sling-dialog-title">{t('极光勋章', 'Aurora Medal')}</h2>
          <p className={styles.rewardMessage}>{t(`恭喜你，集齐全部 ${maxStars} 颗星！`, `Congratulations! You earned all ${maxStars} stars!`)}</p>
          <button type="button" autoFocus onClick={() => setPanel('start')}>
            {t('返回首屏', 'Back to Title')} <Icon name="exit" />
          </button>
        </div>
      </div> : panel === 'overwrite' ? <div className={styles.entry}>
        <div className={styles.overwriteCard}>
          <h2 id="seed-sling-dialog-title">{t('覆盖当前存档？', 'Replace your saved game?')}</h2>
          <p>{t('确认后将从第 1 关重新开始。', 'Start over from level 1.')}</p>
          {overwriteFailed && <p role="alert">{t('未能清除存档，请重试。', 'Could not clear your save. Please try again.')}</p>}
          <div className={styles.overwriteActions}>
            <button type="button" className={styles.entrySecondary} autoFocus onClick={() => setPanel('start')}>{t('取消', 'Cancel')}</button>
            <button type="button" className={styles.overwriteButton} onClick={startNewGame}>{t('确定', 'Confirm')}</button>
          </div>
        </div>
      </div> : <div className={styles.dialogContent}>
        <div className={styles.dialogHeader}>
          <h2 id="seed-sling-dialog-title">{panelTitles[panel]}</h2>
          {standalone && panel === 'map' && <span className={styles.mapStars}><b aria-hidden="true">★</b> {totalStars} / {levels.length * 3} {t('星', 'stars')}</span>}
          <button type="button" className={styles.iconButton} aria-label={panel === 'help' && helpFromSettings ? t('返回设置', 'Back to Settings') : t('关闭', 'Close')}
            onClick={() => setPanel(panel === 'help' && helpFromSettings ? 'settings' : null)}><Icon name={panel === 'help' && helpFromSettings ? 'back' : 'close'} /></button>
        </div>
        {panel === 'settings' && <div className={styles.settingsList}>
          <button type="button" className={styles.settingsRow} role="switch" aria-checked={soundEnabled} onClick={toggleSound}>
            <Icon name={soundEnabled ? 'sound' : 'mute'} /> {t("游戏声音", "Game Sound")} <span className={styles.soundSwitch} aria-hidden="true" />
          </button>
          {levelBadgeTaps === UNLOCK_MENU_TAPS && <button type="button" className={styles.settingsRow} role="switch" aria-checked={allUnlocked}
            onClick={toggleAllUnlocked}>
            <Icon name="lock" /> {t('解锁全部关卡', 'Unlock All Levels')} <span className={styles.soundSwitch} aria-hidden="true" />
          </button>}
          <div className={styles.languageSetting}>
            <span id="language-label">{t('语言', 'Language')}</span>
            <div className={styles.languageOptions} role="group" aria-labelledby="language-label">
              {(['system', 'zh', 'en'] as const).map(option => (
                <button key={option} type="button" aria-pressed={language === option} onClick={() => changeLanguage(option)}>
                  {option === 'system' ? t('跟随系统', 'System Default') : option === 'zh' ? '中文' : 'English'}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className={styles.settingsRow} onClick={() => { setHelpFromSettings(panel === 'settings'); setPanel('help'); }}><Icon name="help" /> {t('玩法说明', 'How to Play')}</button>
        </div>}
        {panel === 'map' && <>
          <div className={styles.chapters} aria-label={t('章节', 'Chapters')}>{chapters.map((_, index) => {
            const locked = !isChapterUnlocked(index, progress, allUnlocked);
            const upcoming = locked && index === chapterTab + 1;
            return <button key={index} type="button" disabled={locked} aria-pressed={chapterTab === index}
              aria-label={locked ? t(`${chapterName(index)}，通关第 ${index * LEVELS_PER_CHAPTER} 关解锁${upcoming ? `，上一章已通关 ${clearedInChapter} / ${LEVELS_PER_CHAPTER} 关` : ''}`, `${chapterName(index)}, clear level ${index * LEVELS_PER_CHAPTER} to unlock`) : chapterName(index)}
              data-upcoming={upcoming || undefined} style={{ '--landscape': `url(${landscapes[index]})` } as CSSProperties} onClick={() => setChapterTab(index)}>
              {locked && <Icon name="lock" />} {chapterName(index)}
              {upcoming && <span className={styles.unlockProgress} aria-hidden="true">
                <span style={{ width: `${100 * clearedInChapter / LEVELS_PER_CHAPTER}%` }} />
              </span>}
            </button>;
          })}</div>
          <p className={styles.chapterDetails}>{t(chapterFocus[chapterTab], englishFocus[chapterTab])} <span>{clearedInChapter} / {LEVELS_PER_CHAPTER} {t('关', 'cleared')}</span></p>
          <div className={styles.levelGrid}>
            {chapterLevels.map(entry => {
              const result = progress[entry.id];
              const locked = !isLevelUnlocked(entry.id, progress, allUnlocked);
              return <button key={entry.id} disabled={locked} aria-current={entry.id === id ? 'true' : undefined} onClick={() => choose(entry.id)}
                aria-label={`${chinese ? `${levelLabel(entry.id)}，${entry.name}` : missionName(entry)}${locked ? t('，未解锁', ', locked') : result ? t(`，${result.stars} 星，最高 ${result.score} 分`, `, ${result.stars} stars, best score ${result.score}`) : ''}`}>
                <strong>{entry.id}</strong>{locked ? <Icon name="lock" /> : <span>{result ? '★'.repeat(result.stars) : '☆'}</span>}
              </button>;
            })}
          </div>
        </>}
        {panel === 'help' && <div className={styles.instructions}>
          <p>{t('点击库存里的任意种子即可装填。按住弹弓上的种子，向后拖动调整力度和角度。沿着白色轨迹瞄准，松手发射。', 'Select a seed to load it. Pull it back to adjust power and angle, follow the white dots, and release to fire.')}</p>
          <p>{t('击落所有巡逻机即可过关。巡逻机从高处摔落或被坠物砸中都会掉血。压在身上的梁板会持续造成伤害。留得越多种子，星级越高。', 'Defeat every drone. Falls, falling debris, and heavy beams deal damage. Save seeds to earn more stars.')}</p>
          <p>{t('玻璃易碎，岩柱结实，蓝色弹力垫能把种子弹向高处。橙色爆爆果能引爆邻近的果实，紫色裂岩果能炸碎附近的岩柱，青色风爆果会把梁柱和巡逻机掀飞。', 'Glass breaks easily, stone pillars resist impact, and blue pads bounce seeds upward. Orange Blast Pods set off nearby pods, purple Rockbreaker Pods shatter nearby stone pillars, and teal Gust Pods fling beams and drones into the air.')}</p>
          <p>{t('侦察机护甲薄，弹簧机耐摔。装甲机和首领机适合用岩壳种或爆芽种对付，盾卫机的正面护盾可用岩壳种穿透，也可以从上方绕开。重型机坠落时能砸坏下方结构。', 'Scouts have light armor; spring drones resist falls. Use Stone or Blast Seeds against armored drones and bosses. Pierce shields with Stone Seeds or attack from above. Falling heavy drones crush structures.')}</p>
          <p>{t(
            `想自由选关时，点击战场左上角的关卡数字 ${UNLOCK_MENU_TAPS} 次，然后打开「设置」并开启「解锁全部关卡」。确认开始新游戏后，开关会关闭并隐藏。`,
            `To play any level, tap the level number in the top-left corner of the arena ${UNLOCK_MENU_TAPS} times. Open Settings and turn on “Unlock All Levels”. Starting a new game turns the switch off and hides it again.`,
          )}</p>
          <dl><dt>{t('弹跳种', 'Bouncy Seed')}</dt><dd>{t('瞄准裸露的目标或结构支点。', 'Aim at exposed drones or structural supports.')}</dd><dt>{t('疾风种', 'Gust Seed')}</dt><dd>{standalone ? t('飞行中亮起青色光圈时，轻点战场任意位置冲刺一次。', 'When the cyan ring appears in flight, tap anywhere in the arena to boost once.') : t('飞行中点击场地或「冲刺」按钮加速一次。', 'Click the arena or Boost in flight to accelerate once.')}</dd><dt>{t('岩壳种', 'Stone Seed')}</dt><dd>{t('质量更大，适合撞击坚固的支撑。', 'A heavier seed for breaking sturdy supports.')}</dd><dt>{t('爆芽种', 'Blast Seed')}</dt><dd>{t('撞上目标或硬障碍时引爆，适合清理挨得近的敌人。', 'Explodes on impact. Use it against clustered enemies.')}</dd></dl>
          {!standalone && <p>{t('键盘玩家可以聚焦场地，用方向键瞄准，空格发射或冲刺。', 'Focus the arena, aim with the arrow keys, and press Space to launch or boost.')}</p>}
        </div>}
      </div>}
    </dialog>}
  </main>;
}
