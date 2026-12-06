package com.efra.training.service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Shared sports-science rules for macrocycle hierarchy (Base -> Específica -> Polimento -> Transição)
 * and periodization models (Linear, Reverse Linear, Block, Undulating).
 */
public final class PeriodizationSupport {

    private PeriodizationSupport() {}

    public static String resolveModel(
            String requestedModel,
            String modality,
            Double distanceKm,
            String priority,
            String experienceLevel
    ) {
        if (requestedModel != null && !requestedModel.isBlank() && !"AUTO".equalsIgnoreCase(requestedModel.trim())) {
            String upper = requestedModel.trim().toUpperCase();
            if (List.of("LINEAR", "REVERSE_LINEAR", "BLOCK", "UNDULATING").contains(upper)) {
                return upper;
            }
        }
        String prio = priority != null ? priority.trim().toUpperCase() : "A";
        if ("B".equals(prio) || "C".equals(prio)) {
            return "UNDULATING";
        }
        String modUpper = modality != null ? modality.trim().toUpperCase() : "RUN";
        double dist = distanceKm != null ? distanceKm : 0.0;
        if ((modUpper.contains("RUN") && dist >= 35.0) || (modUpper.contains("TRIATHLON") && dist >= 140.0)) {
            return "REVERSE_LINEAR";
        }
        String exp = experienceLevel != null ? experienceLevel.toLowerCase() : "";
        if (exp.contains("avançado") || exp.contains("pro")) {
            return "BLOCK";
        }
        return "LINEAR";
    }

    public static String modelLabel(String model) {
        if (model == null) return "Linear Clássica";
        return switch (model.toUpperCase()) {
            case "REVERSE_LINEAR" -> "Linear Reversa";
            case "BLOCK" -> "Em Blocos";
            case "UNDULATING" -> "Ondulatória";
            default -> "Linear Clássica";
        };
    }

    public static String modelDescription(String model) {
        if (model == null) return "Volume alto e baixa intensidade na Base, reduzindo volume e elevando ritmo até a prova.";
        return switch (model.toUpperCase()) {
            case "REVERSE_LINEAR" -> "Começa com estímulos curtos de velocidade e constrói resistência específica/longões rumo às semanas finais (ideal para Maratonas e Longa Distância).";
            case "BLOCK" -> "Blocos concentrados de 2–4 semanas focados em uma valência por vez (Base Aeróbia → VO2 Máx → Limiar/Específico) para quebrar platôs.";
            case "UNDULATING" -> "Alterna semanas de maior volume com semanas de foco técnico/intensidade para manter forma competitiva ao longo da temporada.";
            default -> "Começa com volume aeróbio crescente e baixa intensidade na Base; próximo à prova o volume reduz e o ritmo específico aumenta.";
        };
    }

    public static double progressionMultiplier(String model, double cycleProgress, int weekIndex, boolean isDeload, boolean isTaper) {
        if (isTaper) return 0.65;
        if (isDeload) return 0.75;
        String m = model != null ? model.toUpperCase() : "LINEAR";
        return switch (m) {
            case "REVERSE_LINEAR" -> 0.85 + cycleProgress * 0.48; // starts shorter/sharper, builds volume up to peak
            case "BLOCK" -> {
                int blockStep = Math.floorMod(weekIndex, 4);
                double blockWave = blockStep == 0 ? 0.96 : (blockStep == 1 ? 1.04 : 1.12);
                yield (0.98 + cycleProgress * 0.28) * blockWave;
            }
            case "UNDULATING" -> {
                boolean highVolWeek = (weekIndex % 2 == 0);
                yield (0.98 + cycleProgress * 0.25) * (highVolWeek ? 1.08 : 0.90);
            }
            default -> 1.0 + cycleProgress * 0.35; // LINEAR
        };
    }

    public static Map<String, Object> buildMacrocycleTimeline(
            LocalDate macroStart,
            LocalDate targetDate,
            int transitionWeeks,
            String model,
            LocalDate referenceDate
    ) {
        LocalDate effectiveStart = macroStart != null ? macroStart : (targetDate != null ? targetDate.minusWeeks(6) : LocalDate.now());
        LocalDate effectiveTarget = targetDate != null ? targetDate : effectiveStart.plusWeeks(6);
        if (effectiveStart.isAfter(effectiveTarget)) {
            effectiveStart = effectiveTarget;
        }
        LocalDate ref = referenceDate != null ? referenceDate : LocalDate.now();
        int totalWeeks = (int) Math.max(1, Math.ceil(Math.max(1, ChronoUnit.DAYS.between(effectiveStart, effectiveTarget) + 1) / 7.0));
        int safeTransWeeks = Math.max(0, Math.min(2, transitionWeeks));

        LocalDate startMonday = effectiveStart.with(DayOfWeek.MONDAY);
        int currentWeekNumber = (int) Math.max(1, ChronoUnit.WEEKS.between(startMonday, ref.with(DayOfWeek.MONDAY)) + 1);

        int taperWeeks = totalWeeks >= 4 ? (totalWeeks >= 10 ? 2 : 1) : 1;
        int buildWeeks = Math.max(1, totalWeeks - taperWeeks);
        int baseEndWeek = buildWeeks >= 3 ? Math.max(1, (int) Math.round(buildWeeks * 0.50)) : (buildWeeks >= 2 ? 1 : 0);
        int specificStartWeek = baseEndWeek + 1;
        int specificEndWeek = buildWeeks;
        int taperStartWeek = Math.max(1, totalWeeks - taperWeeks + 1);

        List<Map<String, Object>> phases = new ArrayList<>();
        String mUpper = model != null ? model.toUpperCase() : "LINEAR";

        if (baseEndWeek >= 1) {
            LocalDate pStart = effectiveStart;
            LocalDate pEnd = startMonday.plusWeeks(baseEndWeek).minusDays(1);
            if (pEnd.isAfter(effectiveTarget)) pEnd = effectiveTarget;
            String baseFocus = switch (mUpper) {
                case "REVERSE_LINEAR" -> "Velocidade inicial, economia de corrida & força";
                case "BLOCK" -> "Bloco 1: Capacidade aeróbia & adaptação estrutural";
                case "UNDULATING" -> "Alternância aeróbia/ritmo & base neuromuscular";
                default -> "Volume aeróbio progressivo (Z2) & prevenção articular";
            };
            phases.add(buildPhaseMap(
                    "BASE",
                    mUpper.equals("REVERSE_LINEAR") ? "Velocidade & Base" : "Base (Preparação Geral)",
                    1, baseEndWeek, pStart, pEnd, baseFocus, ref
            ));
        }

        if (specificEndWeek >= specificStartWeek) {
            LocalDate pStart = startMonday.plusWeeks(specificStartWeek - 1);
            if (pStart.isBefore(effectiveStart)) pStart = effectiveStart;
            LocalDate pEnd = startMonday.plusWeeks(specificEndWeek).minusDays(1);
            if (pEnd.isAfter(effectiveTarget)) pEnd = effectiveTarget;
            String specFocus = switch (mUpper) {
                case "REVERSE_LINEAR" -> "Construção de volume longo específico rumo à prova";
                case "BLOCK" -> "Blocos de VO2 Máx → Limiar & ritmo específico";
                case "UNDULATING" -> "Ondulação carga/intensidade + simulados específicos";
                default -> "Limiar anaeróbio, ritmo de prova & simulados";
            };
            phases.add(buildPhaseMap(
                    "SPECIFIC",
                    "Específica / Pré-Competitiva",
                    specificStartWeek, specificEndWeek, pStart, pEnd, specFocus, ref
            ));
        }

        LocalDate taperStart = startMonday.plusWeeks(taperStartWeek - 1);
        if (taperStart.isBefore(effectiveStart)) taperStart = effectiveStart;
        phases.add(buildPhaseMap(
                "TAPER",
                "Polimento (Tapering)",
                taperStartWeek, totalWeeks, taperStart, effectiveTarget,
                "Redução de 30–40% do volume mantendo estímulos curtos para pico de forma", ref
        ));

        if (safeTransWeeks > 0) {
            LocalDate transStart = effectiveTarget.plusDays(1);
            LocalDate transEnd = effectiveTarget.plusWeeks(safeTransWeeks);
            phases.add(buildPhaseMap(
                    "TRANSITION",
                    "Transição Pós-Prova",
                    totalWeeks + 1, totalWeeks + safeTransWeeks, transStart, transEnd,
                    "Recuperação ativa Z1, mobilidade e regeneração física/mental", ref
            ));
        }

        String activePhaseId = phases.stream()
                .filter(p -> Boolean.TRUE.equals(p.get("active")))
                .map(p -> String.valueOf(p.get("id")))
                .findFirst()
                .orElse(ref.isBefore(effectiveStart) ? "BASE" : (ref.isAfter(effectiveTarget) && safeTransWeeks > 0 ? "TRANSITION" : "TAPER"));

        Map<String, Object> timeline = new LinkedHashMap<>();
        timeline.put("model", mUpper);
        timeline.put("modelLabel", modelLabel(mUpper));
        timeline.put("modelDescription", modelDescription(mUpper));
        timeline.put("macroStartDate", effectiveStart.toString());
        timeline.put("targetDate", effectiveTarget.toString());
        timeline.put("totalWeeks", totalWeeks);
        timeline.put("transitionWeeks", safeTransWeeks);
        timeline.put("currentWeekNumber", Math.min(totalWeeks + safeTransWeeks, currentWeekNumber));
        timeline.put("activePhaseId", activePhaseId);
        timeline.put("phases", phases);
        return timeline;
    }

    private static Map<String, Object> buildPhaseMap(
            String id, String label, int startWeek, int endWeek,
            LocalDate startDate, LocalDate endDate, String focus, LocalDate refDate
    ) {
        boolean active = !refDate.isBefore(startDate) && !refDate.isAfter(endDate);
        Map<String, Object> phase = new LinkedHashMap<>();
        phase.put("id", id);
        phase.put("label", label);
        phase.put("startWeek", startWeek);
        phase.put("endWeek", Math.max(startWeek, endWeek));
        phase.put("startDate", startDate.toString());
        phase.put("endDate", endDate.toString());
        phase.put("focus", focus);
        phase.put("active", active);
        return phase;
    }
}
