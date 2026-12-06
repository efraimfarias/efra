import React from 'react';

const resolveFontSize = (className = '') => {
  if (className.includes('w-2.5') || className.includes('h-2.5')) return '11px';
  if (className.includes('w-3.5') || className.includes('h-3.5')) return '15px';
  if (className.includes('w-3') || className.includes('h-3')) return '13px';
  if (className.includes('w-4') || className.includes('h-4')) return '17px';
  if (className.includes('w-5') || className.includes('h-5')) return '21px';
  if (className.includes('w-6') || className.includes('h-6')) return '25px';
  if (className.includes('w-7') || className.includes('h-7')) return '28px';
  if (className.includes('w-8') || className.includes('h-8')) return '32px';
  return '18px';
};

const hasExplicitTextSize = (className = '') =>
  /(?:^|\s)(?:[a-z-]+:)*!?text-(?:\[[^\]]+\]|xs|sm|base|lg|xl|[2-9]xl)!?(?=\s|$)/.test(className);

export function GoogleIcon({ name, className = '', filled = false, style = {} }) {
  const computedFontSize = hasExplicitTextSize(className) ? undefined : resolveFontSize(className);
  return (
    <span
      className={`material-symbols-rounded shrink-0 ${className}`}
      style={{
        ...(computedFontSize ? { fontSize: computedFontSize } : {}),
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 500, 'GRAD' 0, 'opsz' 24`,
        ...style
      }}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}

const makeIcon = (symbolName, defaultFilled = false) =>
  function IconComponent({ className = '', filled = defaultFilled, ...rest }) {
    return <GoogleIcon name={symbolName} className={className} filled={filled} {...rest} />;
  };

export const Plus = makeIcon('add');
export const RefreshCw = makeIcon('sync');
export const Share2 = makeIcon('share');
export const ChevronLeft = makeIcon('chevron_left');
export const ChevronRight = makeIcon('chevron_right');
export const Calendar = makeIcon('calendar_month');
export const Activity = makeIcon('monitoring');
export const Heart = makeIcon('favorite');
export const HeartPulse = makeIcon('monitor_heart');
export const Wind = makeIcon('air');
export const Clock = makeIcon('schedule');
export const Timer = makeIcon('timer');
export const CheckCircle2 = makeIcon('check_circle');
export const AlertCircle = makeIcon('error');
export const AlertTriangle = makeIcon('warning');
export const Circle = makeIcon('circle');
export const MessageSquare = makeIcon('chat_bubble');
export const History = makeIcon('history');
export const TrendingUp = makeIcon('trending_up');
export const Award = makeIcon('workspace_premium');
export const Cpu = makeIcon('memory');
export const Compass = makeIcon('explore');
export const Flame = makeIcon('local_fire_department');
export const Zap = makeIcon('bolt');
export const Footprints = makeIcon('directions_run');
export const Bike = makeIcon('directions_bike');
export const Waves = makeIcon('waves');
export const Dumbbell = makeIcon('fitness_center');
export const Gauge = makeIcon('speed');
export const Route = makeIcon('route');
export const Trophy = makeIcon('emoji_events');
export const Target = makeIcon('target');
export const Stethoscope = makeIcon('stethoscope');
export const Bone = makeIcon('personal_injury');
export const Moon = makeIcon('bedtime');
export const Pill = makeIcon('medication');
export const ShieldAlert = makeIcon('gpp_maybe');
export const ShieldCheck = makeIcon('verified_user');
export const Smartphone = makeIcon('smartphone');
export const Droplets = makeIcon('water_drop');
export const Phone = makeIcon('call');
export const Bell = makeIcon('notifications');
export const Info = makeIcon('info');
export const User = makeIcon('person');
export const Ruler = makeIcon('straighten');
export const Save = makeIcon('save');
export const Check = makeIcon('check');
export const X = makeIcon('close');
export const Trash2 = makeIcon('delete');
export const FileText = makeIcon('description');
export const Sliders = makeIcon('tune');
export const Sparkles = makeIcon('auto_awesome');
export const Layers = makeIcon('layers');
export const Globe = makeIcon('language');
export const LogOut = makeIcon('logout');
export const Settings = makeIcon('settings');
export const BarChart2 = makeIcon('bar_chart');
export const Lock = makeIcon('lock');
export const Eye = makeIcon('visibility');
export const EyeOff = makeIcon('visibility_off');
export const ArrowRight = makeIcon('arrow_forward');
export const ArrowLeft = makeIcon('arrow_back');
export const ArrowUp = makeIcon('arrow_upward');
export const ArrowDown = makeIcon('arrow_downward');
export const Repeat = makeIcon('repeat');
export const KeyRound = makeIcon('key');
export const MapPinOff = makeIcon('location_off');
export const Mountain = makeIcon('landscape');
export const Mail = makeIcon('mail');

export default GoogleIcon;
