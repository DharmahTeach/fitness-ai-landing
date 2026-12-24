/* FitnessAI Bot — interactive SEO calculators (Mifflin-St Jeor & U.S. Navy) */
(function (root) {
    'use strict';

    var GOAL_FACTORS = {
        loss_fast: { factor: 0.80, label: 'Ускоренное похудение (−20%)', proteinPerKg: 1.85, weeklySign: -1 },
        loss: { factor: 0.85, label: 'Комфортное похудение (−15%)', proteinPerKg: 1.80, weeklySign: -1 },
        loss_mild: { factor: 0.90, label: 'Мягкое похудение (−10%)', proteinPerKg: 1.75, weeklySign: -1 },
        maintain: { factor: 1.00, label: 'Поддержание веса', proteinPerKg: 1.60, weeklySign: 0 },
        gain: { factor: 1.12, label: 'Набор мышечной массы (+12%)', proteinPerKg: 1.90, weeklySign: 1 }
    };

    function roundTo(val, step) {
        return Math.round(val / step) * step;
    }

    function clamp(val, min, max) {
        return Math.min(max, Math.max(min, val));
    }

    function computeCalories(input) {
        var sex = input.sex === 'female' ? 'female' : 'male';
        var age = Number(input.age);
        var height = Number(input.height);
        var weight = Number(input.weight);
        var activity = Number(input.activity);
        var goalKey = GOAL_FACTORS[input.goal] ? input.goal : 'loss';
        var goal = GOAL_FACTORS[goalKey];

        if (!isFinite(age) || age < 14 || age > 90) {
            return { error: 'Укажите возраст от 14 до 90 лет.' };
        }
        if (!isFinite(height) || height < 120 || height > 230) {
            return { error: 'Укажите рост от 120 до 230 см.' };
        }
        if (!isFinite(weight) || weight < 35 || weight > 250) {
            return { error: 'Укажите вес от 35 до 250 кг.' };
        }
        if (!isFinite(activity) || activity < 1.1 || activity > 2.2) {
            return { error: 'Выберите уровень физической активности.' };
        }

        // Mifflin-St Jeor equation
        var bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'male' ? 5 : -161);
        var tdee = bmr * activity;
        var floorKcal = sex === 'male' ? 1500 : 1200;
        var rawTarget = Math.round(tdee * goal.factor);
        var floorApplied = rawTarget < floorKcal;
        var targetKcal = Math.max(floorKcal, rawTarget);

        // Adjusted reference weight for BMI > 30 so protein doesn't overshoot
        var heightM = height / 100;
        var bmi = weight / (heightM * heightM);
        var refWeight = weight;
        if (bmi > 30) {
            var idealWeight = (sex === 'male' ? 24.5 : 23.5) * heightM * heightM;
            refWeight = idealWeight + 0.35 * (weight - idealWeight);
        }

        var proteinG = Math.round(refWeight * goal.proteinPerKg);
        var minFatG = Math.round((targetKcal * 0.22) / 9);
        var maxFatG = Math.round((targetKcal * 0.30) / 9);
        var fatG = clamp(Math.round(refWeight * 0.9), minFatG, maxFatG);

        var remainingKcal = targetKcal - proteinG * 4 - fatG * 9;
        var carbsG = Math.max(60, Math.round(remainingKcal / 4));

        var actualKcal = proteinG * 4 + fatG * 9 + carbsG * 4;
        var deltaPerDay = targetKcal - tdee;
        var weeklyKg = Math.round((deltaPerDay * 7 / 7700) * 100) / 100;

        return {
            sex: sex,
            goalKey: goalKey,
            goalLabel: goal.label,
            bmr: Math.round(bmr),
            tdee: Math.round(tdee),
            targetKcal: targetKcal,
            macroKcal: actualKcal,
            proteinG: proteinG,
            fatG: fatG,
            carbsG: carbsG,
            proteinPct: Math.round((proteinG * 4 / actualKcal) * 100),
            fatPct: Math.round((fatG * 9 / actualKcal) * 100),
            carbsPct: Math.round((carbsG * 4 / actualKcal) * 100),
            bmi: Math.round(bmi * 10) / 10,
            weeklyKg: weeklyKg,
            floorApplied: floorApplied,
            floorKcal: floorKcal
        };
    }

    function getBodyFatCategory(sex, pct) {
        if (sex === 'male') {
            if (pct < 6) return 'Критически низкий (соревновательный)';
            if (pct < 14) return 'Атлетическая форма';
            if (pct < 18) return 'Фитнес / хорошая форма';
            if (pct < 25) return 'Норма';
            if (pct < 30) return 'Повышенный';
            return 'Высокий';
        }
        if (pct < 14) return 'Критически низкий (соревновательный)';
        if (pct < 21) return 'Атлетическая форма';
        if (pct < 25) return 'Фитнес / хорошая форма';
        if (pct < 32) return 'Норма';
        if (pct < 37) return 'Повышенный';
        return 'Высокий';
    }

    function computeBodyFat(input) {
        var sex = input.sex === 'female' ? 'female' : 'male';
        var height = Number(input.height);
        var waist = Number(input.waist);
        var neck = Number(input.neck);
        var hip = input.hip !== '' && input.hip !== undefined ? Number(input.hip) : NaN;
        var weight = input.weight !== '' && input.weight !== undefined ? Number(input.weight) : NaN;

        if (!isFinite(height) || height < 120 || height > 230) {
            return { error: 'Укажите рост от 120 до 230 см.' };
        }
        if (!isFinite(neck) || neck < 20 || neck > 70) {
            return { error: 'Укажите обхват шеи от 20 до 70 см.' };
        }
        if (!isFinite(waist) || waist < 45 || waist > 200) {
            return { error: 'Укажите обхват талии от 45 до 200 см.' };
        }

        var rawPct;
        if (sex === 'male') {
            if (waist <= neck) {
                return { error: 'Обхват талии должен быть больше обхвата шеи.' };
            }
            rawPct = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(height)) - 450;
        } else {
            if (!isFinite(hip) || hip < 60 || hip > 200) {
                return { error: 'Укажите обхват бёдер от 60 до 200 см.' };
            }
            if (waist + hip <= neck) {
                return { error: 'Сумма обхватов талии и бёдер должна быть больше обхвата шеи.' };
            }
            rawPct = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.22100 * Math.log10(height)) - 450;
        }

        if (!isFinite(rawPct)) {
            return { error: 'Проверьте корректность введённых замеров в сантиметрах.' };
        }

        var pct = Math.round(clamp(rawPct, 3, 60) * 10) / 10;
        var fatMass = null;
        var leanMass = null;
        if (isFinite(weight) && weight >= 35 && weight <= 250) {
            fatMass = Math.round(weight * (pct / 100) * 10) / 10;
            leanMass = Math.round((weight - fatMass) * 10) / 10;
        }

        return {
            sex: sex,
            bodyFatPct: pct,
            category: getBodyFatCategory(sex, pct),
            fatMass: fatMass,
            leanMass: leanMass
        };
    }

    function fmtNum(n) {
        return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
    }

    function emitEvent(name, params) {
        if (typeof root.trackEvent === 'function') {
            root.trackEvent(name, params);
        }
    }

    function copyText(text) {
        if (typeof root.copyToClipboard === 'function') {
            root.copyToClipboard(text);
            return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(function () {});
        }
    }

    function initCalorieCalc(container) {
        var form = container.querySelector('form');
        var errBox = container.querySelector('[data-calc-error]');
        var resBox = container.querySelector('[data-calc-result]');
        var copyBtn = container.querySelector('[data-calc-copy]');
        if (!form || !errBox || !resBox) return;

        var lastSummary = '';

        function read() {
            var sexInput = form.querySelector('input[name="sex"]:checked');
            return {
                sex: sexInput ? sexInput.value : 'male',
                age: form.elements.age.value,
                height: form.elements.height.value,
                weight: form.elements.weight.value,
                activity: form.elements.activity.value,
                goal: form.elements.goal.value
            };
        }

        function setOut(sel, text) {
            var el = resBox.querySelector(sel);
            if (el) el.textContent = text;
        }

        function render(isSubmit) {
            var out = computeCalories(read());
            if (out.error) {
                errBox.textContent = out.error;
                errBox.hidden = false;
                resBox.hidden = true;
                return;
            }
            errBox.hidden = true;
            resBox.hidden = false;

            setOut('[data-out="target"]', fmtNum(out.targetKcal) + ' ккал');
            setOut('[data-out="bmr"]', fmtNum(out.bmr) + ' ккал');
            setOut('[data-out="tdee"]', fmtNum(out.tdee) + ' ккал');
            setOut('[data-out="protein"]', out.proteinG + ' г');
            setOut('[data-out="protein-pct"]', out.proteinPct + '% от рациона');
            setOut('[data-out="fat"]', out.fatG + ' г');
            setOut('[data-out="fat-pct"]', out.fatPct + '% от рациона');
            setOut('[data-out="carbs"]', out.carbsG + ' г');
            setOut('[data-out="carbs-pct"]', out.carbsPct + '% от рациона');

            var paceText;
            if (Math.abs(out.weeklyKg) < 0.05) {
                paceText = 'Стабильный вес (±0 кг/нед)';
            } else if (out.weeklyKg < 0) {
                paceText = '≈ ' + out.weeklyKg.toFixed(2).replace('.', ',') + ' кг/нед';
            } else {
                paceText = '≈ +' + out.weeklyKg.toFixed(2).replace('.', ',') + ' кг/нед';
            }
            setOut('[data-out="pace"]', paceText);

            var note = 'Формула Миффлина–Сан Жеора. ИМТ ≈ ' + String(out.bmi).replace('.', ',') + '.';
            if (out.floorApplied) {
                note += ' Применён безопасный минимум ' + fmtNum(out.floorKcal) + ' ккал/день — ниже снижать без врача не рекомендуется.';
            } else {
                note += ' Через 14 дней оцените средний вес за неделю и при необходимости скорректируйте норму на ±100–150 ккал.';
            }
            setOut('[data-out="note"]', note);

            lastSummary =
                'Моя норма (' + out.goalLabel + '): ' + fmtNum(out.targetKcal) + ' ккал/день\n' +
                'Белки: ' + out.proteinG + ' г | Жиры: ' + out.fatG + ' г | Углеводы: ' + out.carbsG + ' г\n' +
                'BMR: ' + fmtNum(out.bmr) + ' ккал | Поддержание (TDEE): ' + fmtNum(out.tdee) + ' ккал';

            if (isSubmit) {
                emitEvent('calculator_submit', { type: 'calories', goal: out.goalKey });
            }
        }

        form.addEventListener('input', function () { render(false); });
        form.addEventListener('change', function () { render(false); });
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            render(true);
        });

        if (copyBtn) {
            copyBtn.addEventListener('click', function () {
                if (lastSummary) {
                    copyText(lastSummary);
                    emitEvent('calculator_copy', { type: 'calories' });
                }
            });
        }

        render(false);
    }

    function initBodyFatCalc(container) {
        var form = container.querySelector('form');
        var errBox = container.querySelector('[data-calc-error]');
        var resBox = container.querySelector('[data-calc-result]');
        var hipField = container.querySelector('[data-hip-field]');
        var copyBtn = container.querySelector('[data-calc-copy]');
        if (!form || !errBox || !resBox) return;

        var lastSummary = '';

        function read() {
            var sexInput = form.querySelector('input[name="bf_sex"]:checked');
            return {
                sex: sexInput ? sexInput.value : 'male',
                height: form.elements.bf_height.value,
                waist: form.elements.bf_waist.value,
                neck: form.elements.bf_neck.value,
                hip: form.elements.bf_hip ? form.elements.bf_hip.value : '',
                weight: form.elements.bf_weight ? form.elements.bf_weight.value : ''
            };
        }

        function setOut(sel, text) {
            var el = resBox.querySelector(sel);
            if (el) el.textContent = text;
        }

        function syncSexUI(sex) {
            if (hipField) {
                hipField.hidden = sex !== 'female';
            }
        }

        function render(isSubmit) {
            var data = read();
            syncSexUI(data.sex);
            var out = computeBodyFat(data);
            if (out.error) {
                errBox.textContent = out.error;
                errBox.hidden = false;
                resBox.hidden = true;
                return;
            }
            errBox.hidden = true;
            resBox.hidden = false;

            var pctStr = String(out.bodyFatPct).replace('.', ',') + '%';
            setOut('[data-out="bf-pct"]', pctStr);
            setOut('[data-out="bf-cat"]', out.category);

            if (out.fatMass !== null && out.leanMass !== null) {
                setOut('[data-out="bf-fat-mass"]', String(out.fatMass).replace('.', ',') + ' кг');
                setOut('[data-out="bf-lean-mass"]', String(out.leanMass).replace('.', ',') + ' кг');
                setOut(
                    '[data-out="bf-note"]',
                    'Метод U.S. Navy даёт ориентир по обхватам. Для более точной визуальной оценки и разбора осанки проверьте фото в @BodyMetrics_bot.'
                );
            } else {
                setOut('[data-out="bf-fat-mass"]', '—');
                setOut('[data-out="bf-lean-mass"]', '—');
                setOut(
                    '[data-out="bf-note"]',
                    'Укажите вес, чтобы увидеть жировую и сухую массу в килограммах. Для оценки осанки и пропорций загрузите фото в @BodyMetrics_bot.'
                );
            }

            lastSummary =
                'Оценка % жира (U.S. Navy): ' + pctStr + ' (' + out.category + ')' +
                (out.fatMass !== null ? '\nЖировая масса: ' + String(out.fatMass).replace('.', ',') + ' кг | Сухая масса: ' + String(out.leanMass).replace('.', ',') + ' кг' : '');

            if (isSubmit) {
                emitEvent('calculator_submit', { type: 'bodyfat', sex: out.sex });
            }
        }

        form.addEventListener('input', function () { render(false); });
        form.addEventListener('change', function () { render(false); });
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            render(true);
        });

        if (copyBtn) {
            copyBtn.addEventListener('click', function () {
                if (lastSummary) {
                    copyText(lastSummary);
                    emitEvent('calculator_copy', { type: 'bodyfat' });
                }
            });
        }

        render(false);
    }

    function initAll() {
        document.querySelectorAll('[data-calc="calories"]').forEach(initCalorieCalc);
        document.querySelectorAll('[data-calc="bodyfat"]').forEach(initBodyFatCalc);
    }

    // Export pure calculation helpers for unit testing in Node
    var api = { computeCalories: computeCalories, computeBodyFat: computeBodyFat, roundTo: roundTo };
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        root.FitnessCalculators = api;
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initAll);
        } else {
            initAll();
        }
    }
})(typeof window !== 'undefined' ? window : globalThis);
