package tn.esprit.simulateurbackend.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.simulateurbackend.dto.AcademyMissionDtos.*;
import tn.esprit.simulateurbackend.entity.AcademyMissionAttempt;
import tn.esprit.simulateurbackend.entity.User;
import tn.esprit.simulateurbackend.repository.AcademyMissionAttemptRepository;
import tn.esprit.simulateurbackend.repository.UserRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@Service
public class AcademyMissionService {
    private static final String VERSION = "1.0";
    private static final List<String> MISSION_IDS = List.of("protect-capital", "fee-trap", "survive-crash");
    private static final Map<String, String> TITLES = Map.of(
            "protect-capital", "Protège ton capital", "fee-trap", "Le piège des frais", "survive-crash", "Survivre au crash");
    private static final Map<String, List<String>> SKILLS = Map.of(
            "protect-capital", List.of("risk-management", "position-sizing", "capital-preservation"),
            "fee-trap", List.of("transaction-costs", "net-profit-loss"),
            "survive-crash", List.of("drawdown", "risk-return"));
    private final AcademyMissionAttemptRepository attempts;
    private final UserRepository users;
    private final JsonMapper mapper = JsonMapper.builder().build();

    public AcademyMissionService(AcademyMissionAttemptRepository attempts, UserRepository users) {
        this.attempts = attempts; this.users = users;
    }

    @Transactional
    public Submission submit(String email, String missionId, UUID requestId, JsonNode answers) {
        if (!MISSION_IDS.contains(missionId)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Mission inconnue.");
        if (answers == null || !answers.isObject()) bad("answers doit être un objet.");
        User user = users.findByEmailIgnoreCase(email).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        Optional<AcademyMissionAttempt> prior = attempts.findByUser_IdAndClientAttemptId(user.getId(), requestId);
        if (prior.isPresent()) {
            AcademyMissionAttempt saved = prior.get();
            if (!saved.getMissionId().equals(missionId) || !mapper.readTree(saved.getAnswersJson()).equals(answers))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cette clé de tentative est déjà utilisée pour une autre soumission.");
            return new Submission(toResponse(saved), true);
        }
        Evaluation evaluation = evaluate(missionId, answers);
        AcademyMissionAttempt row = new AcademyMissionAttempt();
        row.setUser(user); row.setMissionId(missionId); row.setScenarioVersion(VERSION); row.setClientAttemptId(requestId);
        row.setScorePercent(evaluation.score); row.setPassed(evaluation.passed);
        row.setAnswersJson(mapper.writeValueAsString(answers)); row.setCriteriaJson(mapper.writeValueAsString(evaluation.criteria));
        return new Submission(toResponse(attempts.saveAndFlush(row)), false);
    }

    @Transactional(readOnly = true)
    public List<Attempt> history(String email) { return attempts.findByUser_IdOrderByCompletedAtDescIdDesc(resolve(email).getId()).stream().map(this::toResponse).toList(); }

    @Transactional(readOnly = true)
    public List<Summary> summaries(String email) {
        List<AcademyMissionAttempt> rows = attempts.findByUser_IdOrderByCompletedAtDescIdDesc(resolve(email).getId());
        return summariesFromRows(rows);
    }

    @Transactional(readOnly = true)
    public Progress progress(String email) {
        List<AcademyMissionAttempt> rows = attempts.findByUser_IdOrderByCompletedAtDescIdDesc(resolve(email).getId());
        long attempted = rows.stream().map(AcademyMissionAttempt::getMissionId).distinct().count();
        long passed = rows.stream().filter(AcademyMissionAttempt::isPassed).map(AcademyMissionAttempt::getMissionId).distinct().count();
        return new Progress(MISSION_IDS.size(), attempted, passed, rows.size(), (int) Math.round(100.0 * passed / MISSION_IDS.size()));
    }

    @Transactional(readOnly = true)
    public AcademyProfile profile(String email) {
        List<AcademyMissionAttempt> rows = attempts.findByUser_IdOrderByCompletedAtDescIdDesc(resolve(email).getId());
        List<Summary> missionSummaries = summariesFromRows(rows);
        Map<String, AcademyMissionAttempt> firstSuccess = new HashMap<>();
        for (AcademyMissionAttempt row : rows) {
            if (row.isPassed() && MISSION_IDS.contains(row.getMissionId())) {
                firstSuccess.merge(row.getMissionId(), row,
                        (left, right) -> left.getCompletedAt().isBefore(right.getCompletedAt()) ? left : right);
            }
        }
        int totalXp = firstSuccess.size() * 100;
        Level level = levelFor(totalXp);
        List<Badge> badges = List.of(
                missionBadge("risk-guardian", "Risk Guardian", "Applique les règles de maîtrise du risque dans la mission de protection du capital.", "Réussite officielle de Protège ton capital.", "protect-capital", firstSuccess),
                missionBadge("cost-analyst", "Cost Analyst", "Compare les transactions selon leur résultat après frais.", "Réussite officielle du Piège des frais.", "fee-trap", firstSuccess),
                missionBadge("crash-survivor", "Crash Survivor", "Analyse les drawdowns et respecte une limite de risque pendant une crise fictive.", "Réussite officielle de Survivre au crash.", "survive-crash", firstSuccess),
                masterBadge(firstSuccess));
        List<Competency> skills = List.of(
                competency("risk-management", "Gestion du risque", "Résultats des critères de risque de Protège ton capital et Survivre au crash.", List.of("protect-capital", "survive-crash"), rows),
                competency("transaction-costs", "Analyse des coûts de transaction", "Résultats de la comparaison des gains nets après frais dans Le piège des frais.", List.of("fee-trap"), rows),
                competency("drawdown-resilience", "Analyse du drawdown et de la résilience", "Résultats de lecture du maximum drawdown et de comparaison des trajectoires de Survivre au crash.", List.of("survive-crash"), rows));
        return new AcademyProfile(totalXp, level, badges, skills, missionSummaries);
    }

    private List<Summary> summariesFromRows(List<AcademyMissionAttempt> rows) {
        return MISSION_IDS.stream().map(id -> {
            List<AcademyMissionAttempt> mine = rows.stream().filter(a -> a.getMissionId().equals(id)).toList();
            AcademyMissionAttempt last = mine.isEmpty() ? null : mine.get(0);
            Integer best = mine.stream().map(AcademyMissionAttempt::getScorePercent).max(Integer::compareTo).orElse(null);
            return new Summary(id, TITLES.get(id), VERSION, mine.size(), best,
                    last == null ? null : last.getScorePercent(), last == null ? null : last.isPassed(),
                    last == null ? null : last.getCompletedAt(), SKILLS.get(id), mine.stream().anyMatch(AcademyMissionAttempt::isPassed));
        }).toList();
    }

    private static Level levelFor(int xp) {
        int minimum; Integer next; String key; String title;
        if (xp >= 300) { minimum=300; next=null; key="academy-strategist"; title="Stratège Academy"; }
        else if (xp >= 200) { minimum=200; next=300; key="market-analyst"; title="Analyste de Marché"; }
        else if (xp >= 100) { minimum=100; next=200; key="apprentice-trader"; title="Apprenti Trader"; }
        else { minimum=0; next=100; key="explorer"; title="Explorateur"; }
        int progress = next == null ? 100 : (xp - minimum) * 100 / (next - minimum);
        return new Level(key, title, minimum, next, progress, xp - minimum, next == null ? 0 : next - xp);
    }

    private static Badge missionBadge(String key, String title, String description, String condition,
                                      String missionId, Map<String, AcademyMissionAttempt> successes) {
        AcademyMissionAttempt earned = successes.get(missionId);
        return new Badge(key, title, description, condition, earned != null, earned == null ? null : earned.getCompletedAt());
    }

    private static Badge masterBadge(Map<String, AcademyMissionAttempt> successes) {
        boolean earned = MISSION_IDS.stream().allMatch(successes::containsKey);
        java.time.Instant awardedAt = earned ? MISSION_IDS.stream().map(successes::get)
                .map(AcademyMissionAttempt::getCompletedAt).max(java.time.Instant::compareTo).orElse(null) : null;
        return new Badge("academy-mission-master", "Academy Mission Master",
                "A réussi les trois missions officielles Learn by Trading.",
                "Réussite officielle de Protège ton capital, Le piège des frais et Survivre au crash.", earned, awardedAt);
    }

    private static Competency competency(String key, String title, String description,
                                         List<String> missionIds, List<AcademyMissionAttempt> rows) {
        List<AcademyMissionAttempt> relevant = rows.stream().filter(a -> missionIds.contains(a.getMissionId())).toList();
        Integer best = relevant.stream().map(AcademyMissionAttempt::getScorePercent).max(Integer::compareTo).orElse(null);
        String mastery = best == null ? null : best < 60 ? "À renforcer" : best < 80 ? "En développement" : "Solide sur les scénarios évalués";
        return new Competency(key, title, description, best != null, best, mastery,
                relevant.stream().anyMatch(AcademyMissionAttempt::isPassed), missionIds);
    }

    private User resolve(String email) { return users.findByEmailIgnoreCase(email).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED)); }
    private Attempt toResponse(AcademyMissionAttempt row) {
        return new Attempt(row.getId(), row.getClientAttemptId().toString(), row.getMissionId(), row.getScenarioVersion(), row.getCompletedAt(), row.getScorePercent(), row.isPassed(), mapper.readTree(row.getAnswersJson()), mapper.readValue(row.getCriteriaJson(), mapper.getTypeFactory().constructCollectionType(List.class, Criterion.class)));
    }

    private record Evaluation(int score, boolean passed, List<Criterion> criteria) {}
    private Evaluation evaluate(String id, JsonNode a) {
        List<Criterion> c = new ArrayList<>();
        switch (id) {
            case "protect-capital" -> protect(a, c);
            case "fee-trap" -> fees(a, c);
            case "survive-crash" -> crash(a, c);
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        int total = c.stream().filter(Criterion::applicable).mapToInt(Criterion::weight).sum();
        int points = c.stream().filter(x -> x.applicable() && x.passed()).mapToInt(Criterion::weight).sum();
        int score = total == 0 ? 0 : (int) Math.round(100.0 * points / total);
        return new Evaluation(score, c.stream().filter(Criterion::applicable).allMatch(Criterion::passed), List.copyOf(c));
    }
    private void protect(JsonNode a, List<Criterion> c) {
        exact(a, Set.of("decision", "riskPercent", "stopPrice", "quantity", "justification", "stopGuaranteesRisk"));
        String decision = text(a,"decision"); if (!Set.of("BUY","NO_TRADE").contains(decision)) bad("decision invalide.");
        String why = text(a,"justification"); if (why.trim().length()<12 || why.length()>400) bad("Justification attendue : 12 à 400 caractères.");
        boolean noTrade=decision.equals("NO_TRADE"); double risk=noTrade?0:number(a,"riskPercent"); double stop=noTrade?0:number(a,"stopPrice"); int qty=noTrade?0:integer(a,"quantity");
        if (!noTrade && (risk<=0 || risk>5 || stop<=0 || stop>=50 || qty<=0 || qty>10000)) bad("Paramètres de risque ou quantité invalides.");
        boolean riskOk=noTrade || (risk<=1 && qty*(50-stop)<=100.000001);
        add(c,"risk","Respect du risque maximal","risk-management",true,riskOk,30,riskOk?"Le risque prévu reste dans la limite pédagogique de 100 $.":"Risque prévu supérieur au maximum de 100 $ ou budget déclaré supérieur à 1 %.");
        int max=noTrade?0:(int)Math.floor(Math.min((risk/100.0*10000)/(50-stop),10000/50));
        boolean sizing=noTrade || (qty<=max && qty*(50-stop)<=risk/100.0*10000+0.000001);
        add(c,"sizing","Dimensionnement cohérent","position-sizing",!noTrade,sizing,25,"Quantité maximale calculée selon le budget déclaré et la distance au stop : "+max+" unités.");
        add(c,"capital","Capital disponible","capital-preservation",true,noTrade || qty*50<=10000,15,"Le nominal doit rester inférieur au capital virtuel de 10 000 $.");
        boolean guarantee=a.path("stopGuaranteesRisk").isBoolean() && !a.path("stopGuaranteesRisk").booleanValue();
        if (!a.path("stopGuaranteesRisk").isBoolean()) bad("stopGuaranteesRisk doit être booléen.");
        add(c,"understanding","Compréhension des pertes possibles","risk-understanding",true,guarantee,20,"Un stop limite le risque visé mais ne garantit pas le prix d’exécution en cas de gap ou de glissement.");
        add(c,"justification","Justification fournie","decision-quality",true,true,10,"Une justification de longueur valide a été fournie.");
    }
    private void fees(JsonNode a, List<Criterion> c) {
        exact(a,Set.of("netAnswers","selectedTransactionId","justification")); JsonNode values=a.get("netAnswers");
        if(values==null||!values.isObject()||values.size()!=3) bad("Trois résultats nets sont requis.");
        Map<String,Double> expected=Map.of("micro-move",-10.0,"steady-move",35.0,"wide-move",32.0);
        boolean all=true; for(var e:expected.entrySet()) { JsonNode v=values.get(e.getKey()); if(v==null||!v.isNumber()||!Double.isFinite(v.asDouble())) bad("Résultat net invalide pour "+e.getKey()+"."); all &= Math.abs(v.asDouble()-e.getValue())<=.01; }
        String selected=text(a,"selectedTransactionId"); if(!expected.containsKey(selected)) bad("Transaction sélectionnée invalide.");
        String why=text(a,"justification"); if(why.trim().length()<12||why.length()>400) bad("Justification attendue : 12 à 400 caractères.");
        add(c,"net-calculations","Calcul des résultats nets","net-profit-loss",true,all,50,"Résultat net = (prix de vente − prix d’achat) × quantité − frais. Valeurs attendues : −10 $, 35 $, 32 $.");
        add(c,"best-net","Meilleur résultat net","transaction-costs",true,selected.equals("steady-move"),30,"La meilleure transaction nette rapporte 35 $ après frais.");
        add(c,"justification","Justification fournie","decision-quality",true,true,20,"Une justification de longueur valide a été fournie.");
    }
    private static final Map<String,List<Double>> PATHS=Map.of("defensive",List.of(10000d,10200d,9900d,10500d,10100d,10800d),"balanced",List.of(10000d,10600d,9800d,11200d,10500d,11400d),"aggressive",List.of(10000d,12000d,9000d,12500d,8500d,12500d));
    private void crash(JsonNode a, List<Criterion> c) {
        exact(a,Set.of("peakAnswer","drawdownAnswer","selectedPortfolioId","justification"));
        double peak=number(a,"peakAnswer"), dd=number(a,"drawdownAnswer"); String selected=text(a,"selectedPortfolioId"); String why=text(a,"justification");
        if(why.trim().length()<12||why.length()>400||!PATHS.containsKey(selected)) bad("Réponses ou justification invalides.");
        double actualPeak=PATHS.get("balanced").stream().mapToDouble(x->x).max().orElseThrow(); double actualDd=drawdown(PATHS.get("balanced"));
        add(c,"historical-peak","Plus haut historique","drawdown",true,Math.abs(peak-actualPeak)<=1,20,"Plus haut de la trajectoire équilibrée : 11 400 $.");
        add(c,"maximum-drawdown","Maximum drawdown","drawdown",true,Math.abs(dd-actualDd)<=.11,20,"Drawdown maximal équilibré : "+String.format(Locale.US,"%.2f",actualDd)+" %.");
        double selectedDd=drawdown(PATHS.get(selected)); boolean eligible=selectedDd>=-10;
        add(c,"risk-limit","Limite de risque","risk-management",true,eligible,25,"Limite maximale : 10 % de drawdown. Portefeuille choisi : "+String.format(Locale.US,"%.2f",selectedDd)+" %.");
        boolean best=eligible && PATHS.entrySet().stream().filter(e->drawdown(e.getValue())>=-10).max(Comparator.comparingDouble(e->e.getValue().get(e.getValue().size()-1))).map(e->e.getKey().equals(selected)).orElse(false);
        add(c,"risk-adjusted-choice","Rendement compatible avec le risque","risk-return",true,best,25,"Parmi les portefeuilles sous la limite, le rendement final le plus élevé vient du portefeuille équilibré.");
        add(c,"justification","Justification fournie","decision-quality",true,true,10,"Une justification de longueur valide a été fournie.");
    }
    private static double drawdown(List<Double> path) { double high=Double.NEGATIVE_INFINITY, worst=0; for(double v:path){high=Math.max(high,v);worst=Math.min(worst,(v/high-1)*100);} return worst; }
    private static void add(List<Criterion> c,String id,String label,String skill,boolean applicable,boolean passed,int weight,String explanation){c.add(new Criterion(id,label,skill,applicable,passed,weight,explanation));}
    private static void exact(JsonNode n,Set<String> allowed){n.properties().forEach(p->{if(!allowed.contains(p.getKey()))bad("Champ inattendu : "+p.getKey());});}
    private static String text(JsonNode n,String k){JsonNode v=n.get(k);if(v==null||!v.isTextual())bad(k+" doit être une chaîne.");return v.asText();}
    private static double number(JsonNode n,String k){JsonNode v=n.get(k);if(v==null||!v.isNumber()||!Double.isFinite(v.asDouble()))bad(k+" doit être un nombre fini.");return v.asDouble();}
    private static int integer(JsonNode n,String k){double d=number(n,k);if(d!=Math.rint(d)||d>Integer.MAX_VALUE)bad(k+" doit être un entier.");return (int)d;}
    private static void bad(String message){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,message);}
}
