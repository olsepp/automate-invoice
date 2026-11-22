# EMTA forest transactions notice (metsatehingute teatis)

Reference files for the XML export, downloaded unchanged from emta.ee.

| File                                                               | Source                                                                                                                                               |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `metsainfo_xml_andmetabeli_kirjeldus.xml`                          | XML Schema (despite the `.xml` name). https://www.emta.ee/sites/default/files/documents/2021-02/metsainfo_xml_andmetabeli_kirjeldus.xml              |
| `raieoiguse_metsamaterjali_muugi_ostu_teatise_taitmise_juhend.pdf` | Filling guide (Estonian). https://www.emta.ee/sites/default/files/documents/2021-02/raieoiguse_metsamaterjali_muugi_ostu_teatise_taitmise_juhend.pdf |

The unit tests validate generated files against this XSD.

EMTA also publishes `metsainfo_xml_andmetabeli_naidis.xml` as a "sample". It's actually a looser copy of
the same schema: the four section containers are optional, negative numbers are allowed and `metsateatis`
may be 1 character long. We target the stricter schema above, so our files are valid under both.
