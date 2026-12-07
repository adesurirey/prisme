/**
 * The Méthode screen (issues #199, #229): the shared static-page frame —
 * back and share chrome — over the web page's prose, ported verbatim;
 * the share offers the page's public URL.
 *
 * Keep in sync with web/src/pages/methode.astro — the copy is ported,
 * not shared (#183). App adaptations only: « le site » reads « Prisme »,
 * and the web's toc and back link stay on the web. Counts come from
 * the Outlet config (`@prisme/domain`), never hard-coded.
 */

import { LEANING_LABELS, type Leaning, outlets } from '@prisme/domain';
import { useRouter } from 'expo-router';

import { METHODE_WEB_URL } from '@/data/pages';
import { Prose, RouteLink, Section, StaticPage } from '@/screens/static-page';

const perLeaning = (leaning: Leaning): number =>
  outlets.filter((o) => o.leaning === leaning).length;

export function Methode() {
  const router = useRouter();
  return (
    <StaticPage
      title="Comment fonctionne Prisme"
      shareUrl={METHODE_WEB_URL}
      onBack={() => router.back()}
    >
      <Prose>
        Cette page explique d’où viennent les articles affichés sur Prisme,
        comment se forment les sujets, ce que voient les modèles de langage et
        ce que Prisme s’interdit.
      </Prose>

      <Section title="Ce que Prisme montre">
        <Prose>
          Prisme rassemble ce que les grands médias français mettent à la une,
          le regroupe par sujet et compare la façon dont la gauche, le centre et
          la droite le traitent. Rien n’est inventé&nbsp;: chaque article
          provient du flux public de son média, et il n’est signalé «&nbsp;à la
          une&nbsp;» que si le média l’y a lui-même placé.
        </Prose>
        <Prose>
          Les articles consacrés au même événement forment un sujet. Quand
          plusieurs médias s’en emparent, la page du sujet indique combien de
          médias le traitent à gauche, au centre et à droite. Elle présente
          ensuite, pour chaque camp, une courte synthèse et les différences de
          traitement.
        </Prose>
        <Prose>
          La page d’accueil se lit de trois façons. «&nbsp;Tout&nbsp;» affiche
          les sujets apparus au cours des 24 dernières heures, du plus récent au
          plus ancien&nbsp;; c’est la seule liste complète.
          «&nbsp;Brûlant&nbsp;», l’affichage par défaut, porte sur les 24
          dernières heures et classe les sujets selon leur dynamique&nbsp;: un
          sujet remonte chaque fois qu’un média le reprend, puis redescend quand
          on cesse d’en parler. «&nbsp;Top&nbsp;» classe les sujets des 24
          dernières heures selon le nombre de médias qui les traitent.
        </Prose>
        <Prose>
          Par défaut, la barre de couverture compte les médias&nbsp;: chacun
          compte pour une voix, quelle que soit sa taille. Un bouton permet de
          passer à une autre lecture, l’exposition, où chaque média pèse selon
          son audience (ses visites mensuelles, certifiées quand ces chiffres
          existent, estimées sinon). Un plafond empêche les plus grands médias
          d’écraser les autres. L’exposition ne remplace pas la
          couverture&nbsp;: les deux lectures portent sur la même barre.
        </Prose>
      </Section>

      <Section title="Comment se forment les sujets">
        <Prose>
          Toutes les heures, Prisme récupère le flux RSS de chaque média,
          c’est-à-dire la liste publique où il diffuse ses titres, accompagnés
          de quelques lignes de présentation (le chapeau). Prisme ne lit jamais
          les articles eux-mêmes&nbsp;: aucun texte d’article n’est téléchargé,
          conservé ou reproduit. Tout le travail repose sur le titre et le
          chapeau que le média publie déjà pour tous ses lecteurs. Chaque média
          est traité de la même façon, à partir de la même source et de la même
          quantité de texte, ce qui permet de les comparer à armes égales.
        </Prose>
        <Prose>
          Cinq modèles de langage transforment ensuite ces titres en sujets. Le
          premier détermine, pour chaque article, s’il s’agit d’une information,
          d’un éditorial ou d’autre chose, et à quelle rubrique il appartient.
          Le deuxième regroupe les articles qui traitent du même événement. Le
          troisième contrôle chaque rattachement en se posant une seule
          question&nbsp;: ce titre parle-t-il bien du même fait que le sujet
          existant&nbsp;? Le quatrième rédige le titre du sujet&nbsp;: un titre
          neutre, en français, tiré de l’ensemble des titres du groupe et jamais
          repris d’un seul média. Le cinquième écrit les synthèses et les
          différences de traitement de chaque camp.
        </Prose>
        <Prose>
          Ces modèles ne voient que des titres et des chapeaux, jamais le texte
          complet d’un article, y compris pour les articles réservés aux
          abonnés. Une synthèse ne résume donc que ce que montrent les titres et
          les chapeaux&nbsp;: la façon dont chaque camp présente le sujet, pas
          le contenu détaillé des articles. Les modèles ne décident pas seuls
          pour autant. Un sujet n’existe que si au moins deux médias le
          reprennent, chaque rattachement est vérifié, et un article qui ne
          trouve pas sa place est réexaminé au passage suivant plutôt que rangé
          de force.
        </Prose>
        <Prose>
          Un sujet reste ouvert tant que les médias continuent d’en parler. Il
          accepte de nouveaux articles pendant au moins 24 heures, chaque nouvel
          article prolonge ce délai, et il se referme quand plus aucun article
          ne paraît. Si l’événement est encore couvert le lendemain, les
          articles rejoignent donc le même sujet&nbsp;; un nouvel épisode ne
          commence qu’après une période de silence. Un sujet quitte la une quand
          plus aucun média n’en a parlé pendant la période affichée, et non à
          heure fixe. Sa page reste ensuite consultable telle quelle.
        </Prose>
      </Section>

      <Section title="On classe les médias, pas les articles">
        <Prose>
          {`Chaque média est classé à la main dans l’une de cinq tendances\u00a0: ${LEANING_LABELS.gauche.toLowerCase()}, ${LEANING_LABELS['centre-gauche'].toLowerCase()}, ${LEANING_LABELS.centre.toLowerCase()}, ${LEANING_LABELS['centre-droite'].toLowerCase()} ou ${LEANING_LABELS.droite.toLowerCase()}. `}
          Aucun modèle n’intervient dans ce classement, et les articles ne sont
          jamais classés&nbsp;: la tendance est celle du média, pas celle de
          l’article.
        </Prose>
        <Prose>
          {`Sur Prisme, les médias sont regroupés en trois camps\u00a0: ${perLeaning('gauche') + perLeaning('centre-gauche')} à gauche (dont ${perLeaning('centre-gauche')} au centre gauche), ${perLeaning('centre')} au centre et ${perLeaning('centre-droite') + perLeaning('droite')} à droite (dont ${perLeaning('centre-droite')} au centre droit). `}
          La fiche de chaque média indique sa tendance précise. Les sources de
          chaque classement, et leurs éventuels désaccords, sont détaillées sur
          la page{' '}
          <RouteLink route="/classement">
            «&nbsp;Classement politique des médias&nbsp;»
          </RouteLink>
          .
        </Prose>
      </Section>

      <Section title="L’angle mort">
        <Prose>
          Sur la page d’un sujet, la mention «&nbsp;angle mort&nbsp;» signale
          qu’un camp ne traite pas un événement repris par les deux autres, pas
          même dans un éditorial. Tout le monde en parle, sauf lui.
        </Prose>
        <Prose>
          Un angle mort est un constat, pas une accusation. Prisme relève ce que
          chaque média a publié ou non sur un événement, pendant toute la durée
          du sujet. Il ne porte aucun jugement sur le média ni sur l’importance
          de l’information. Choisir ce qu’on met à la une fait partie du travail
          d’un média&nbsp;; Prisme se contente de rendre ce choix visible.
        </Prose>
      </Section>

      <Section title="Ce que Prisme ne fait pas">
        <Prose>
          Prisme ne réécrit aucun titre&nbsp;: chaque article garde son titre
          d’origine et renvoie vers le site du média. Aucun texte d’article
          n’est reproduit&nbsp;: Prisme n’affiche que les titres des articles et
          ses propres synthèses. Aucun média n’est classé automatiquement&nbsp;:
          chaque classement est fait à la main et s’appuie sur des sources.
        </Prose>
        <Prose>
          Prisme ne note pas la fiabilité des médias et ne dit pas si une
          information est vraie ou fausse. Il ne cherche pas non plus à
          équilibrer les camps&nbsp;:
          {` la répartition inégale des ${outlets.length} médias reflète celle de la presse nationale française (voir la page `}
          <RouteLink route="/classement">
            «&nbsp;Classement politique des médias&nbsp;»
          </RouteLink>
          ). Cette même page indique, pour chaque média, s’il s’oppose à la
          fouille de textes et de données (TDM).
        </Prose>
      </Section>
    </StaticPage>
  );
}
