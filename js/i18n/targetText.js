const TARGET_TEXT={
 ru:{selected:'Выбранный противник',health:'Здоровье цели',level:'Ур.',recovering:'Восстановление здоровья',poison:'Яд',seconds:'с'},
 en:{selected:'Selected enemy',health:'Target health',level:'Lv',recovering:'Health recovery',poison:'Poison',seconds:'s'},
 es:{selected:'Enemigo seleccionado',health:'Salud del objetivo',level:'Nv.',recovering:'Recuperación de salud',poison:'Veneno',seconds:'s'}
};
export const targetText=(key,language='ru')=>TARGET_TEXT[language]?.[key]||TARGET_TEXT.ru[key]||key;
