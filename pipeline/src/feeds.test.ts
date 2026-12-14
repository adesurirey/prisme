import { describe, expect, it } from 'vitest';
import { parseFeed } from './feeds.ts';

// Fixed collection instant for the Undated-Article tests: 14:00 UTC on
// 7 October 2026 (16:00 in Paris).
const NOW = new Date('2026-10-07T14:00:00Z');
const stamp = NOW.toISOString();

describe('parseFeed', () => {
  it('parses an RSS item into headline, url, date and teaser', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <title>Un outlet</title>
        <item>
          <title>Une info importante</title>
          <link>https://exemple.fr/article-1</link>
          <pubDate>Mon, 06 Oct 2025 10:00:00 +0200</pubDate>
          <description>Le chapeau de l'article.</description>
        </item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items).toHaveLength(1);
    expect(items[0].headline).toBe('Une info importante');
    expect(items[0].url).toBe('https://exemple.fr/article-1');
    expect(items[0].publishedAt).toBe('2025-10-06T08:00:00.000Z');
    expect(items[0].teaser).toBe("Le chapeau de l'article.");
    expect(items[0].imageUrl).toBeUndefined();
  });

  it('parses an Atom entry (published, href link, CDATA title)', () => {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title><![CDATA[Grève dans les transports]]></title>
          <link rel="alternate" href="https://exemple.fr/greve"/>
          <published>2025-10-06T09:30:00Z</published>
          <summary>Les lignes perturbées.</summary>
        </entry>
      </feed>`;

    const { items } = parseFeed(xml);

    expect(items).toHaveLength(1);
    expect(items[0].headline).toBe('Grève dans les transports');
    expect(items[0].url).toBe('https://exemple.fr/greve');
    expect(items[0].publishedAt).toBe('2025-10-06T09:30:00.000Z');
    expect(items[0].teaser).toBe('Les lignes perturbées.');
  });

  it('extracts the image from an enclosure or media:content', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"
           xmlns:media="http://search.yahoo.com/mrss/"><channel>
        <item>
          <title>Avec image</title>
          <link>https://exemple.fr/a</link>
          <enclosure url="https://exemple.fr/photo.jpg" type="image/jpeg" length="123"/>
        </item>
        <item>
          <title>Image media:content</title>
          <link>https://exemple.fr/b</link>
          <media:content url="https://exemple.fr/med.jpg" medium="image"/>
        </item>
        <item>
          <title>Image media:thumbnail</title>
          <link>https://exemple.fr/c</link>
          <media:thumbnail url="https://exemple.fr/thumb.jpg"/>
        </item>
        <item>
          <title>Image media:content dans media:group (Blast)</title>
          <link>https://exemple.fr/e</link>
          <media:group>
            <media:content url="https://exemple.fr/group.jpg" height="152" width="270"/>
          </media:group>
        </item>
        <item>
          <title>Sans image</title>
          <link>https://exemple.fr/d</link>
        </item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].imageUrl).toBe('https://exemple.fr/photo.jpg');
    expect(items[1].imageUrl).toBe('https://exemple.fr/med.jpg');
    expect(items[2].imageUrl).toBe('https://exemple.fr/thumb.jpg');
    expect(items[3].imageUrl).toBe('https://exemple.fr/group.jpg');
    expect(items[4].imageUrl).toBeUndefined();
    // No credit in the feed, none invented.
    for (const item of items) expect(item.photoCredit).toBeUndefined();
  });

  describe('the photo credit (<media:credit>, ADR-0046)', () => {
    const rss = (item: string) => `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel>
        <item><title>Titre</title><link>https://exemple.fr/a</link>${item}</item>
      </channel></rss>`;
    const first = (item: string) => parseFeed(rss(item)).items[0];

    it('reads the credit inside the media:content of the chosen image', () => {
      const item = first(`
        <media:content url="https://exemple.fr/m.jpg" medium="image">
          <media:credit scheme="urn:ebu">KENZO TRIBOUILLARD/AFP</media:credit>
        </media:content>`);
      expect(item.imageUrl).toBe('https://exemple.fr/m.jpg');
      expect(item.photoCredit).toBe('KENZO TRIBOUILLARD/AFP');
    });

    it('reads a bare credit with no attributes', () => {
      const item = first(`
        <media:content url="https://exemple.fr/m.jpg">
          <media:credit>evannovostro / ADOBE STOCK</media:credit>
        </media:content>`);
      expect(item.photoCredit).toBe('evannovostro / ADOBE STOCK');
    });

    it('reads the credit inside a media:group, on the content or on the group', () => {
      const onContent = first(`
        <media:group>
          <media:content url="https://exemple.fr/g.jpg">
            <media:credit>Sipa Press</media:credit>
          </media:content>
        </media:group>`);
      expect(onContent.imageUrl).toBe('https://exemple.fr/g.jpg');
      expect(onContent.photoCredit).toBe('Sipa Press');

      const onGroup = first(`
        <media:group>
          <media:content url="https://exemple.fr/g.jpg"/>
          <media:credit>Hans Lucas via AFP</media:credit>
        </media:group>`);
      expect(onGroup.imageUrl).toBe('https://exemple.fr/g.jpg');
      expect(onGroup.photoCredit).toBe('Hans Lucas via AFP');
    });

    it('falls back to the item-level credit for an enclosure image', () => {
      const item = first(`
        <enclosure url="https://exemple.fr/e.jpg" type="image/jpeg" length="1"/>
        <media:credit>Philippe Wojazer / Reuters</media:credit>`);
      expect(item.imageUrl).toBe('https://exemple.fr/e.jpg');
      expect(item.photoCredit).toBe('Philippe Wojazer / Reuters');
    });

    it('falls back to the item-level credit when the media element names none', () => {
      const item = first(`
        <media:content url="https://exemple.fr/m.jpg"/>
        <media:credit>REUTERS</media:credit>`);
      expect(item.photoCredit).toBe('REUTERS');
    });

    it('prefers the media element’s own credit to the item-level one', () => {
      const item = first(`
        <media:content url="https://exemple.fr/m.jpg">
          <media:credit>Photographe</media:credit>
        </media:content>
        <media:credit>Autre</media:credit>`);
      expect(item.photoCredit).toBe('Photographe');
    });

    it('has no credit when the feed names no author', () => {
      const item = first(
        '<media:content url="https://exemple.fr/m.jpg" medium="image"/>',
      );
      expect(item.imageUrl).toBe('https://exemple.fr/m.jpg');
      expect(item.photoCredit).toBeUndefined();
    });

    it('credits no image that is not there', () => {
      expect(first('<media:credit>AFP</media:credit>').photoCredit).toBe(
        undefined,
      );
    });

    it('cleans entities, markup and whitespace, keeping the case', () => {
      const item = first(`
        <media:content url="https://exemple.fr/m.jpg">
          <media:credit><![CDATA[  <b>Jean  Dupont</b>
            / D&#233;p&#234;ches &amp; Co  ]]></media:credit>
        </media:content>`);
      expect(item.photoCredit).toBe('Jean Dupont / Dépêches & Co');

      const encoded = first(`
        <media:content url="https://exemple.fr/m.jpg">
          <media:credit>&lt;a href="https://x.fr"&gt;Jean&lt;/a&gt; / AFP</media:credit>
        </media:content>`);
      expect(encoded.photoCredit).toBe('Jean / AFP');
    });

    it('drops an empty credit', () => {
      const item = first(`
        <media:content url="https://exemple.fr/m.jpg">
          <media:credit>  <![CDATA[ <br/> ]]>  </media:credit>
        </media:content>`);
      expect(item.photoCredit).toBeUndefined();
    });

    it('drops a credit that names nobody, like a lone dash', () => {
      const item = first(`
        <media:content url="https://exemple.fr/m.jpg">
          <media:credit>-</media:credit>
        </media:content>`);
      expect(item.imageUrl).toBe('https://exemple.fr/m.jpg');
      expect(item.photoCredit).toBeUndefined();
    });

    it('drops a credit too long to be an author line', () => {
      const long = `IMAGO/piemags via Reuters Connect - Mini Onion - F. Legrand - COMEO - Q. Jun/Shutterstock - ${'x'.repeat(20)}`;
      expect(long.length).toBeGreaterThan(80);
      const item = first(`
        <media:content url="https://exemple.fr/m.jpg">
          <media:credit>${long}</media:credit>
        </media:content>`);
      expect(item.imageUrl).toBe('https://exemple.fr/m.jpg');
      expect(item.photoCredit).toBeUndefined();
    });

    it('never reads the media description, title or caption (ADR-0003)', () => {
      const item = first(`
        <media:content url="https://exemple.fr/m.jpg">
          <media:title>LEGENDE-TITRE</media:title>
          <media:description type="plain">LEGENDE-DESCRIPTION</media:description>
          <media:credit>AFP</media:credit>
        </media:content>`);
      expect(JSON.stringify(item)).not.toContain('LEGENDE');
      const noCredit = first(`
        <media:content url="https://exemple.fr/m.jpg">
          <media:description>LEGENDE-DESCRIPTION</media:description>
        </media:content>`);
      expect(noCredit.photoCredit).toBeUndefined();
      expect(JSON.stringify(noCredit)).not.toContain('LEGENDE');
    });
  });

  it('gives an empty publishedAt when neither the item nor its URL carries a date', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <item><title>Sans date</title><link>https://exemple.fr/x</link></item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].publishedAt).toBe('');
  });

  it('falls back to atom content when there is no summary', () => {
    const xml = `<?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title>Titre</title>
          <link href="https://exemple.fr/y"/>
          <content type="html">&lt;p&gt;Un paragraphe.&lt;/p&gt;</content>
        </entry>
      </feed>`;

    expect(parseFeed(xml).items[0].teaser).toContain('Un paragraphe.');
  });

  it('decodes HTML entities in headline, url and teaser', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item>
          <title><![CDATA[Novak Djokovic d&#xE9;croche &#xE0; P&#xE9;kin]]></title>
          <link>https://exemple.fr/a?x=1&amp;y=2</link>
          <description><![CDATA[&lt;p&gt;Un &amp; deux&lt;/p&gt;]]></description>
        </item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].headline).toBe('Novak Djokovic décroche à Pékin');
    expect(items[0].url).toBe('https://exemple.fr/a?x=1&y=2');
    expect(items[0].teaser).toBe('Un & deux');
  });

  it('strips a " - Source" headline suffix named by the source element (Google News mirror, ADR-0021)', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item>
          <title>Une info importante - Marianne</title>
          <link>https://news.google.com/rss/articles/CBMiTOKEN?oc=5</link>
          <pubDate>Fri, 16 Oct 2026 05:00:10 GMT</pubDate>
          <source>Marianne</source>
          <description>&lt;a href="https://news.google.com/rss/articles/CBMiTOKEN?oc=5"&gt;Une info importante&lt;/a&gt;&nbsp;&nbsp;&lt;font color="#6f6f6f"&gt;Marianne&lt;/font&gt;</description>
        </item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].headline).toBe('Une info importante');
    // The mirror has no teaser: its description only repeats the headline.
    expect(items[0].teaser).toBe('');
    expect(items[0].publishedAt).toBe('2026-10-16T05:00:10.000Z');
  });

  it('keeps a mirror teaser that adds real text beyond the headline', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item>
          <title>Une info importante - Autre media</title>
          <link>https://news.google.com/rss/articles/CBMiTOKEN?oc=5</link>
          <source>Autre media</source>
          <description>&lt;font&gt;Une info importante&lt;/font&gt;&lt;p&gt;Et voici un vrai chapeau, différent du titre.&lt;/p&gt;</description>
        </item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].headline).toBe('Une info importante');
    expect(items[0].teaser).toBe(
      'Et voici un vrai chapeau, différent du titre.',
    );
  });

  it('strips emojis from headlines, including ZWJ and variation selectors', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item>
          <title>🔴 Cyclisme : à 20 ans, le Français Paul Seixas s'impose</title>
          <link>https://exemple.fr/a</link>
        </item>
        <item>
          <title>⚽️ Foot : une victoire ⚽ de ⁉️ peu 👨‍👩‍👧‍👦 en famille</title>
          <link>https://exemple.fr/b</link>
        </item>
        <item>
          <title>▶️ Replay : le résumé vidéo</title>
          <link>https://exemple.fr/c</link>
        </item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].headline).toBe(
      "Cyclisme : à 20 ans, le Français Paul Seixas s'impose",
    );
    expect(items[1].headline).toBe('Foot : une victoire de peu en famille');
    expect(items[2].headline).toBe('Replay : le résumé vidéo');
  });

  it('parses a CDATA-wrapped pubDate and survives an unparseable one (Challenges)', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item>
          <title><![CDATA[ Titre ]]></title>
          <link><![CDATA[ https://exemple.fr/a ]]></link>
          <pubDate><![CDATA[ Sat, 10 Oct 2026 16:05:00 +0000 ]]></pubDate>
        </item>
        <item>
          <title><![CDATA[ Autre ]]></title>
          <link><![CDATA[ https://exemple.fr/b ]]></link>
          <pubDate><![CDATA[ pas une date ]]></pubDate>
        </item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].publishedAt).toBe('2026-10-10T16:05:00.000Z');
    expect(items[1].publishedAt).toBe('');
  });

  it('exposes the channel lastBuildDate as updatedAt', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <lastBuildDate>Tue, 07 Oct 2026 14:06:16 +0200</lastBuildDate>
        <item><title>X</title><link>https://exemple.fr/x</link></item>
      </channel></rss>`;

    expect(parseFeed(xml).updatedAt).toBe('2026-10-07T12:06:16.000Z');
  });

  it('gives an empty updatedAt when the channel has no build date', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <item><title>X</title><link>https://exemple.fr/x</link></item>
      </channel></rss>`;

    expect(parseFeed(xml).updatedAt).toBe('');
  });

  it('dates SPIP feeds from dc:date when pubDate is absent (Le Monde diplomatique, issue #166)', () => {
    // Real shapes from https://www.monde-diplomatique.fr/rss/ : the date is
    // <dc:date> (ISO 8601), and the description mixes a real chapô with
    // XML-escaped tag links the teaser must shed.
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"
        xmlns:dc="http://purl.org/dc/elements/1.1/"
        xmlns:content="http://purl.org/rss/1.0/modules/content/">
        <channel>
          <title>Le Monde diplomatique</title>
          <item>
            <title>Les démocrates, maîtres du Capitole</title>
            <link>https://www.monde-diplomatique.fr/carnet/2026-11-06-Les-democrates</link>
            <dc:date>2026-11-06T17:55:43Z</dc:date>
            <description>La vague est plus forte que prévu. Tous les États indécis ont basculé (…)
 / &lt;a href=&#034;https://www.monde-diplomatique.fr/index/sujet/politique&#034;&gt;Politique&lt;/a&gt;, &lt;a href=&#034;https://www.monde-diplomatique.fr/index/sujet/elections&#034;&gt;Élections&lt;/a&gt;
            </description>
          </item>
        </channel>
      </rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].publishedAt).toBe('2026-11-06T17:55:43.000Z');
    expect(items[0].datedAtCollection).toBeUndefined();
    // teaserFrom strips the tag links but keeps their labels (existing
    // behaviour shared with other feeds that embed HTML in descriptions).
    expect(items[0].teaser).toBe(
      'La vague est plus forte que prévu. Tous les États indécis ont basculé (…) / Politique , Élections',
    );
  });

  it('prefers pubDate when both pubDate and dc:date exist', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
        <channel>
          <item>
            <title>Titre</title>
            <link>https://exemple.fr/titre</link>
            <pubDate>Mon, 06 Oct 2025 10:00:00 +0200</pubDate>
            <dc:date>2025-10-06T05:00:00Z</dc:date>
          </item>
        </channel>
      </rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].publishedAt).toBe('2025-10-06T08:00:00.000Z');
  });
});

describe('parseFeed — Undated Articles (ADR-0007, collection-time stamping)', () => {
  it('stamps an undated item with the collection instant, its URL day being fresh (summer, +02:00)', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <item><title>Le Parisien</title><link>https://www.leparisien.fr/international/les-inepties-de-la-france-07-10-2026-NBXYDQGVGJACZD47XKSIMXKNGM.php</link></item>
      </channel></rss>`;

    const { items } = parseFeed(xml, NOW);

    // The exact collection instant, never an invented clock time.
    expect(items[0].publishedAt).toBe(stamp);
    expect(items[0].datedAtCollection).toBe(true);
  });

  it('handles the winter offset (+01:00) and the /archives/ slug shape', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <item><title>Archives</title><link>https://www.leparisien.fr/archives/5-decembre-on-vend-25-de-velos-en-plus-28-11-2019-8204574.php</link></item>
      </channel></rss>`;

    const { items } = parseFeed(xml, NOW);

    // The URL day (28-11-2019) is older than the live window: the
    // collection stamp must not resurrect archive headlines as fresh.
    expect(items).toHaveLength(0);
  });

  it('dates an undated Atom entry from its URL too', () => {
    const xml = `<?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title>Titre</title>
          <link href="https://www.leparisien.fr/sports/une-histoire-07-10-2026-ABC123.php"/>
        </entry>
      </feed>`;

    const { items } = parseFeed(xml, NOW);

    expect(items[0].publishedAt).toBe(stamp);
    expect(items[0].datedAtCollection).toBe(true);
  });

  it('keeps the feed date as exact time when both a date and a dated URL exist', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <item>
          <title>Daté</title>
          <link>https://www.leparisien.fr/sports/histoire-07-10-2026-ABC123.php</link>
          <pubDate>Wed, 07 Oct 2026 08:30:00 +0200</pubDate>
        </item>
      </channel></rss>`;

    const { items } = parseFeed(xml, NOW);

    expect(items[0].publishedAt).toBe('2026-10-07T06:30:00.000Z');
    expect(items[0].datedAtCollection).toBeUndefined();
  });

  it('ignores date-like URL segments that are not a DD-MM-YYYY publication day', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <item><title>Faux</title><link>https://exemple.fr/99-99-2026-abc</link></item>
        <item><title>Page</title><link>https://exemple.fr/page/2</link></item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].publishedAt).toBe('');
    expect(items[0].datedAtCollection).toBeUndefined();
    expect(items[1].publishedAt).toBe('');
  });

  it('rejects impossible calendar dates in the URL', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0"><channel>
        <item><title>Février 30</title><link>https://www.leparisien.fr/x/histoire-30-02-2026-ABC123.php</link></item>
      </channel></rss>`;

    const { items } = parseFeed(xml);

    expect(items[0].publishedAt).toBe('');
    expect(items[0].datedAtCollection).toBeUndefined();
  });
});
