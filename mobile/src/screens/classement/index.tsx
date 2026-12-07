/**
 * The Classement screen (issues #199, #229): the shared static-page
 * frame — back and share chrome — over the web page's prose and its
 * Outlet directory; the share offers the page's public URL.
 *
 * Keep in sync with web/src/pages/classement-politique-des-medias.astro
 * — the copy is ported, not shared (#183). App adaptations only:
 * « Sur le site » reads « Sur Prisme », and the web's toc and back link
 * stay on the web. Counts, labels and the directory come bundled from
 * the Outlet config (`@prisme/domain`), not from the fetched
 * outlets.json (ADR-0043 unchanged): never hard-coded.
 */

import {
  excludedOutlets,
  frenchTypography,
  LEANING_LABELS,
  type Leaning,
  OUTLETS_CHECKED_AT,
  outlets,
} from '@prisme/domain';
import { formatParisDate } from '@prisme/format';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { CLASSEMENT_WEB_URL } from '@/data/pages';
import { Prose, RouteLink, Section, StaticPage } from '@/screens/static-page';
import { useTheme } from '@/theme';

import { InsetGroup, InsetGroupRow } from './InsetGroup';
import { OutletDirectory } from './OutletDirectory';

const perLeaning = (leaning: Leaning): number =>
  outlets.filter((o) => o.leaning === leaning).length;

const LEANINGS_SENTENCE = `Chaque média est classé à la main dans l’une de cinq tendances\u00a0: ${LEANING_LABELS.gauche.toLowerCase()}, ${LEANING_LABELS['centre-gauche'].toLowerCase()}, ${LEANING_LABELS.centre.toLowerCase()}, ${LEANING_LABELS['centre-droite'].toLowerCase()} ou ${LEANING_LABELS.droite.toLowerCase()}.`;

export function Classement() {
  const router = useRouter();
  const theme = useTheme();
  const updatedAt = formatParisDate(new Date(OUTLETS_CHECKED_AT), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <StaticPage
      title="Classement politique des médias"
      shareUrl={CLASSEMENT_WEB_URL}
      onBack={() => router.back()}
    >
      <Text style={[styles.updated, { color: theme.muted }]}>
        {`Mis à jour le ${updatedAt}`}
      </Text>
      <Prose>
        {`Prisme suit les articles de ${outlets.length} médias français. ${LEANINGS_SENTENCE} `}
        Sur Prisme, ces tendances sont regroupées en trois camps (gauche,
        centre, droite)&nbsp;: le centre gauche est rattaché à la gauche, le
        centre droit à la droite. C’est ce regroupement qu’utilisent les
        légendes, les barres de couverture et les synthèses.
      </Prose>
      <Prose>
        Cette page explique, pour chaque média, sur quelles sources repose son
        classement et où ces sources divergent. La collecte des articles, la
        formation des sujets et la rédaction des synthèses sont expliquées sur
        la page{' '}
        <RouteLink route="/methode">
          «&nbsp;Comment fonctionne Prisme&nbsp;»
        </RouteLink>
        .
      </Prose>

      {/* The charts' slot: « Par tendance | Par audience » (#230). */}
      <View testID="classement-charts" />

      <Section title="On classe les médias, pas les articles">
        <Prose>
          Un article du <Text style={styles.emphasis}>Figaro</Text> peut
          défendre une idée de gauche&nbsp;: il n’est pas classé pour autant.
          Seul le média l’est, d’après sa ligne éditoriale dans la durée,
          c’est-à-dire ce qu’il choisit de mettre en avant et ce qu’il laisse de
          côté. Ce classement est fait à la main&nbsp;; aucun modèle de langage
          ne classe les médias ni les articles.
        </Prose>
        <Prose>
          Chaque classement s’appuie sur au moins deux sources publiques et
          indépendantes&nbsp;: une échelle idéologique fondée sur des données,
          et des travaux de référence. Ces sources sont citées plus bas pour
          chaque média. Lorsqu’elles se contredisent, le désaccord est signalé.
        </Prose>
        <Prose>
          L’échelle de référence est FrIdéo, publiée en 2026 par le French News
          Lab. Elle situe 30 médias français les uns par rapport aux autres en
          croisant jusqu’à neuf familles d’indices (propriétaire, charte
          éditoriale, vocabulaire, perception du public, etc.). Chaque média y
          reçoit un score, négatif s’il penche à gauche, positif s’il penche à
          droite, assorti d’une marge d’incertitude et d’une zone, de l’extrême
          gauche à l’extrême droite. Le zéro est le milieu de ces 30 médias, pas
          un centre politique absolu. Quand la marge d’incertitude englobe ce
          milieu, l’échelle ne tranche pas&nbsp;: la zone indiquée par le score
          est alors retenue, mais à titre indicatif, et la note du média le
          précise.
        </Prose>
        <Prose>
          Prisme n’a pas de catégorie extrême gauche ni extrême droite&nbsp;:
          les médias que FrIdéo place dans ces zones sont rattachés à la gauche
          et à la droite. Pour les médias que FrIdéo ne couvre pas, le
          classement repose sur les autres sources.
        </Prose>
      </Section>

      <Section title="Une sélection qui ne cherche pas l’équilibre">
        <Prose>
          {`Les ${outlets.length} médias sont retenus pour leur audience et leur poids éditorial, pas pour équilibrer les camps. La répartition est donc inégale\u00a0: ${perLeaning('gauche')} à gauche, ${perLeaning('centre-gauche')} au centre gauche, ${perLeaning('centre')} au centre, ${perLeaning('centre-droite')} au centre droit et ${perLeaning('droite')} à droite, à l’image de la presse nationale française. `}
          Ce déséquilibre fait partie de ce que Prisme veut montrer&nbsp;:
          certains sujets ne sont repris que d’un seul côté. Sur chaque page de
          sujet, la barre de couverture et la mention «&nbsp;angle mort&nbsp;»
          le font apparaître (voir{' '}
          <RouteLink route="/methode">«&nbsp;L’angle mort&nbsp;»</RouteLink>
          ).
        </Prose>
      </Section>

      <Section title="Les médias exclus">
        <Prose>
          Certains médias ne figurent pas dans la sélection. Voici pourquoi.
        </Prose>
        <InsetGroup>
          {excludedOutlets.map((excluded) => (
            <InsetGroupRow key={excluded.id}>
              <Text style={[styles.excludedName, { color: theme.ink }]}>
                {excluded.name}
              </Text>
              <Text style={[styles.excludedReason, { color: theme.prose }]}>
                {frenchTypography(excluded.publicReason)}
              </Text>
            </InsetGroupRow>
          ))}
        </InsetGroup>
      </Section>

      <Section title="Média par média">
        <OutletDirectory />
      </Section>
    </StaticPage>
  );
}

const styles = StyleSheet.create({
  // Tucked under the title: the web's mt-2, against the title's own
  // bottom margin plus the content gap.
  updated: { fontSize: 13, marginTop: -24 },
  emphasis: { fontStyle: 'italic' },
  excludedName: { fontSize: 16, fontWeight: '500' },
  excludedReason: { fontSize: 15, lineHeight: 22 },
});
