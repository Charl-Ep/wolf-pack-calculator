import type { TmaMessageKey } from './tmaErrors';

export type Locale = 'zh-CN' | 'en-US';

export type MessageKey =
  | TmaMessageKey
  | 'label.mode'
  | 'label.elapsed'
  | 'label.heading'
  | 'label.speed'
  | 'label.initialHeading'
  | 'label.initialSpeed'
  | 'label.reset'
  | 'label.newHeading'
  | 'label.course'
  | 'label.courseEnd'
  | 'label.odometer'
  | 'label.measurementPrecision'
  | 'label.speedChange'
  | 'label.speedChangeEnd'
  | 'label.target'
  | 'label.observation'
  | 'label.relativeBearing'
  | 'label.absoluteBearing'
  | 'label.aob'
  | 'label.map'
  | 'label.show'
  | 'label.headingChanging'
  | 'label.eventList'
  | 'event.init'
  | 'event.courseChangeStart'
  | 'event.courseChangeEnd'
  | 'event.speedChangeStart'
  | 'event.speedChangeEnd'
  | 'event.relativeBearing'
  | 'event.absoluteBearing'
  | 'event.headingAbbr'
  | 'event.odometerAbbr'
  | 'mode.cruise'
  | 'mode.courseChanging'
  | 'mode.speedChanging';

const messages: Record<Locale, Record<MessageKey, string>> = {
  'zh-CN': {
    'error.courseActionDisabledDuringSpeedChange': '变速中不能执行变向操作。',
    'error.speedActionDisabledDuringCourseChange': '变向中不能执行变速操作。',
    'error.observationDisabledDuringCourseChange': '变向中不能提交观测。',
    'error.observationDisabledDuringSpeedChange': '变速中不能提交观测。',
    'error.courseEndRequiresCourseChange': '当前不在变向状态，不能结束变向。',
    'error.speedEndRequiresSpeedChange': '当前不在变速状态，不能结束变速。',
    'error.invalidObservationInput': '观测角度不是有效数字。',
    'label.mode': '模式',
    'label.elapsed': '相对计时',
    'label.heading': '航向',
    'label.speed': '航速',
    'label.initialHeading': '初始航向',
    'label.initialSpeed': '初始航速',
    'label.reset': '重置',
    'label.newHeading': '新航向',
    'label.course': '变向',
    'label.courseEnd': '变向结束',
    'label.odometer': '航程',
    'label.measurementPrecision': '测量精度',
    'label.speedChange': '变速',
    'label.speedChangeEnd': '变速结束',
    'label.target': '目标',
    'label.observation': '观测',
    'label.relativeBearing': '相对方位',
    'label.absoluteBearing': '绝对方位',
    'label.aob': 'AOB',
    'label.map': '地图',
    'label.show': '显示',
    'label.headingChanging': '变向中',
    'label.eventList': '事件列表',
    'event.init': '初始化',
    'event.courseChangeStart': '变向开始',
    'event.courseChangeEnd': '变向结束',
    'event.speedChangeStart': '变速开始',
    'event.speedChangeEnd': '变速结束',
    'event.relativeBearing': '相对方位',
    'event.absoluteBearing': '绝对方位',
    'event.headingAbbr': 'hdg',
    'event.odometerAbbr': 'odo',
    'mode.cruise': '巡航',
    'mode.courseChanging': '变向中',
    'mode.speedChanging': '变速中',
  },
  'en-US': {
    'error.courseActionDisabledDuringSpeedChange': 'Course actions are disabled during speed changes.',
    'error.speedActionDisabledDuringCourseChange': 'Speed actions are disabled during course changes.',
    'error.observationDisabledDuringCourseChange': 'Observations are disabled during course changes.',
    'error.observationDisabledDuringSpeedChange': 'Observations are disabled during speed changes.',
    'error.courseEndRequiresCourseChange': 'Course change cannot end because the calculator is not course-changing.',
    'error.speedEndRequiresSpeedChange': 'Speed change cannot end because the calculator is not speed-changing.',
    'error.invalidObservationInput': 'Observation bearing is not a valid number.',
    'label.mode': 'Mode',
    'label.elapsed': 'Elapsed',
    'label.heading': 'Heading',
    'label.speed': 'Speed',
    'label.initialHeading': 'Initial hdg',
    'label.initialSpeed': 'Initial speed',
    'label.reset': 'Reset',
    'label.newHeading': 'New hdg',
    'label.course': 'Course',
    'label.courseEnd': 'End course',
    'label.odometer': 'Odometer',
    'label.measurementPrecision': 'Precision',
    'label.speedChange': 'Speed',
    'label.speedChangeEnd': 'End speed',
    'label.target': 'Target',
    'label.observation': 'Bearing',
    'label.relativeBearing': 'Rel bearing',
    'label.absoluteBearing': 'Abs bearing',
    'label.aob': 'AOB',
    'label.map': 'Map',
    'label.show': 'Show',
    'label.headingChanging': 'Changing',
    'label.eventList': 'Event list',
    'event.init': 'Init',
    'event.courseChangeStart': 'Course change start',
    'event.courseChangeEnd': 'Course change end',
    'event.speedChangeStart': 'Speed change start',
    'event.speedChangeEnd': 'Speed change end',
    'event.relativeBearing': 'relative bearing',
    'event.absoluteBearing': 'absolute bearing',
    'event.headingAbbr': 'hdg',
    'event.odometerAbbr': 'odo',
    'mode.cruise': 'Cruise',
    'mode.courseChanging': 'Course changing',
    'mode.speedChanging': 'Speed changing',
  },
};

export function defaultLocale(): Locale {
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US';
}

export function translate(locale: Locale, key: MessageKey): string {
  return messages[locale][key];
}
