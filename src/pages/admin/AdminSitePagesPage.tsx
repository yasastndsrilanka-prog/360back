import React, { useEffect, useState } from 'react';
import { Check, Plus, Save, Trash2 } from 'lucide-react';
import { AdminShell } from '../../components/admin/AdminShell';
import { ImageFieldControl } from '../../components/admin/ImageFieldControl';
import { RichTextInput } from '../../components/admin/RichTextInput';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { saveAdminSettings } from '../../services/cmsAdminApi';
import type { SiteSettings, SocialPlatform } from '../../types/cms';

type SubTabKey =
  | 'home_hero'
  | 'branding'
  | 'watch_story'
  | 'who_we_are'
  | 'stats_workflow'
  | 'page_heroes'
  | 'about_leadership'
  | 'enquiry_sections'
  | 'contact_whatsapp';

const SUB_TABS: Array<{ key: SubTabKey; label: string }> = [
  { key: 'home_hero', label: 'Home Hero' },
  { key: 'branding', label: 'Site Logos & Branding' },
  { key: 'watch_story', label: 'Watch Our Story' },
  { key: 'who_we_are', label: 'Who We Are & Ecosystem' },
  { key: 'stats_workflow', label: 'Stats & Workflow' },
  { key: 'page_heroes', label: 'All Page Heroes' },
  { key: 'about_leadership', label: 'About Us & Leadership' },
  { key: 'enquiry_sections', label: 'Enquiry Form & Labels' },
  { key: 'contact_whatsapp', label: 'Contact, WhatsApp & Socials' },
];

export const AdminSitePagesPage: React.FC = () => {
  const { user, bootstrap, refreshBootstrap } = useAdminAuth();
  const canEdit = user?.role !== 'viewer';
  const [activeTab, setActiveTab] = useState<SubTabKey>('home_hero');
  const [draft, setDraft] = useState<SiteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (bootstrap?.cms.settings && !draft) {
      setDraft(structuredClone(bootstrap.cms.settings));
    }
  }, [bootstrap, draft]);

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const updated = await saveAdminSettings(draft);
      setDraft(structuredClone(updated));
      await refreshBootstrap(true);
      setNotice('Site settings saved and published live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Site Content, Page Heroes & Global Settings"
      subtitle="Customize headlines, hero banners, Watch Our Story media, WhatsApp bubbles, contact info, and social links."
      headerRight={
        canEdit ? (
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !draft}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E51B2A] hover:bg-[#c81523] text-white text-[13.5px] font-semibold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        ) : undefined
      }
    >
      {notice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-medium flex items-center gap-2">
          <Check className="w-4 h-4" />
          {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium">
          {error}
        </div>
      )}

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-2 pb-5 border-b border-neutral-200 mb-6">
        {SUB_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`px-4 py-2 rounded-xl text-[13px] font-semibold transition-all cursor-pointer ${
              activeTab === t.key
                ? 'bg-[#111317] text-white shadow-sm'
                : 'bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {draft && activeTab === 'home_hero' && (
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
          <h2 className="text-[17px] font-bold text-neutral-900">Home Hero Section</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Headline Line 1
              </label>
              <input
                type="text"
                value={draft.homeHero.headlineLine1}
                onChange={(e) =>
                  setDraft({ ...draft, homeHero: { ...draft.homeHero, headlineLine1: e.target.value } })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Headline Line 2
              </label>
              <input
                type="text"
                value={draft.homeHero.headlineLine2}
                onChange={(e) =>
                  setDraft({ ...draft, homeHero: { ...draft.homeHero, headlineLine2: e.target.value } })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
          </div>

          <RichTextInput
            label="Intro Paragraph (Supports Bold & Italic)"
            value={draft.homeHero.introParagraph}
            onChange={(val) =>
              setDraft({ ...draft, homeHero: { ...draft.homeHero, introParagraph: val } })
            }
            rows={3}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Primary CTA Label
              </label>
              <input
                type="text"
                value={draft.homeHero.primaryCtaLabel}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    homeHero: { ...draft.homeHero, primaryCtaLabel: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Secondary CTA Label
              </label>
              <input
                type="text"
                value={draft.homeHero.secondaryCtaLabel}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    homeHero: { ...draft.homeHero, secondaryCtaLabel: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
          </div>

          <ImageFieldControl
            label="Home Hero Background Image"
            value={draft.homeHero.heroImageUrl}
            onChange={(url) =>
              setDraft({ ...draft, homeHero: { ...draft.homeHero, heroImageUrl: url } })
            }
            folder="heroes"
          />

          <ImageFieldControl
            label="Home Hero Center Logo Overlay"
            value={draft.homeHero.heroLogoUrl}
            onChange={(url) =>
              setDraft({ ...draft, homeHero: { ...draft.homeHero, heroLogoUrl: url } })
            }
            folder="logos"
          />

          <ImageFieldControl
            label="Optional Home Hero Video Background (MP4 / WEBM)"
            value={draft.homeHero.heroVideoUrl}
            onChange={(url) =>
              setDraft({ ...draft, homeHero: { ...draft.homeHero, heroVideoUrl: url } })
            }
            folder="videos"
            acceptTypes="video"
          />
        </div>
      )}

      {draft && activeTab === 'branding' && (
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
          <div>
            <h2 className="text-[17px] font-bold text-neutral-900">Global Site Logos & Branding</h2>
            <p className="text-[12.5px] text-neutral-500 mt-1">
              Connect your official 360 Management logos and favicon stored in Media Library or Supabase Storage.
            </p>
          </div>
          <ImageFieldControl
            label="Light / White Header Logo (For Dark Backgrounds)"
            value={draft.branding?.logoLightUrl || ''}
            onChange={(url) =>
              setDraft({
                ...draft,
                branding: { ...(draft.branding || { logoLightUrl: '', logoDarkUrl: '', faviconUrl: '' }), logoLightUrl: url },
              })
            }
            folder="logos"
            helperText="Displayed on dark navigation headers, footers, and hero overlays."
          />
          <ImageFieldControl
            label="Dark / Black Brand Logo (For Light Backgrounds)"
            value={draft.branding?.logoDarkUrl || ''}
            onChange={(url) =>
              setDraft({
                ...draft,
                branding: { ...(draft.branding || { logoLightUrl: '', logoDarkUrl: '', faviconUrl: '' }), logoDarkUrl: url },
              })
            }
            folder="logos"
            helperText="Displayed on light sections, corporate headers, and portal screens."
          />
          <ImageFieldControl
            label="Website Favicon"
            value={draft.branding?.faviconUrl || ''}
            onChange={(url) =>
              setDraft({
                ...draft,
                branding: { ...(draft.branding || { logoLightUrl: '', logoDarkUrl: '', faviconUrl: '' }), faviconUrl: url },
              })
            }
            folder="logos"
            helperText="Square PNG icon shown in browser tabs."
          />
        </div>
      )}

      {draft && activeTab === 'watch_story' && (
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
          <h2 className="text-[17px] font-bold text-neutral-900">Watch Our Story Card</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">Eyebrow</label>
              <input
                type="text"
                value={draft.watchStory.eyebrow}
                onChange={(e) =>
                  setDraft({ ...draft, watchStory: { ...draft.watchStory, eyebrow: e.target.value } })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">Title</label>
              <input
                type="text"
                value={draft.watchStory.title}
                onChange={(e) =>
                  setDraft({ ...draft, watchStory: { ...draft.watchStory, title: e.target.value } })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
          </div>

          <RichTextInput
            label="Story Description (Supports Bold & Italic)"
            value={draft.watchStory.description}
            onChange={(val) =>
              setDraft({ ...draft, watchStory: { ...draft.watchStory, description: val } })
            }
            rows={4}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Primary CTA Label
              </label>
              <input
                type="text"
                value={draft.watchStory.primaryCtaLabel}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    watchStory: { ...draft.watchStory, primaryCtaLabel: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Secondary CTA Label
              </label>
              <input
                type="text"
                value={draft.watchStory.secondaryCtaLabel}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    watchStory: { ...draft.watchStory, secondaryCtaLabel: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
          </div>

          <ImageFieldControl
            label="Story Cover Photo"
            value={draft.watchStory.imageUrl}
            onChange={(url) =>
              setDraft({ ...draft, watchStory: { ...draft.watchStory, imageUrl: url } })
            }
            folder="story"
          />

          <ImageFieldControl
            label="Story Video URL (YouTube / Vimeo / Uploaded MP4)"
            value={draft.watchStory.videoUrl}
            onChange={(url) =>
              setDraft({ ...draft, watchStory: { ...draft.watchStory, videoUrl: url } })
            }
            folder="videos"
            acceptTypes="video"
            placeholder="https://youtube.com/... or /uploads/videos/..."
          />
        </div>
      )}

      {draft && activeTab === 'who_we_are' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
            <h2 className="text-[17px] font-bold text-neutral-900">Who We Are Section</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Heading Prefix
                </label>
                <input
                  type="text"
                  value={draft.whoWeAre.headingPrefix}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whoWeAre: { ...draft.whoWeAre, headingPrefix: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Heading Highlight (Red)
                </label>
                <input
                  type="text"
                  value={draft.whoWeAre.headingHighlight}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whoWeAre: { ...draft.whoWeAre, headingHighlight: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
            </div>

            <ImageFieldControl
              label="Who We Are Side Photo"
              value={draft.whoWeAre.imageUrl}
              onChange={(url) =>
                setDraft({ ...draft, whoWeAre: { ...draft.whoWeAre, imageUrl: url } })
              }
              folder="home"
            />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-neutral-800">
                  Paragraphs (Bold & Italic Supported)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      whoWeAre: {
                        ...draft.whoWeAre,
                        paragraphs: [...draft.whoWeAre.paragraphs, ''],
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-neutral-300 text-[12px] font-semibold hover:border-[#E51B2A] hover:text-[#E51B2A] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Paragraph
                </button>
              </div>
              {draft.whoWeAre.paragraphs.map((p, idx) => (
                <div key={idx} className="rounded-xl border border-neutral-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-bold text-neutral-500">
                      Paragraph {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          whoWeAre: {
                            ...draft.whoWeAre,
                            paragraphs: draft.whoWeAre.paragraphs.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="text-red-500 hover:text-red-700 text-[11.5px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                  <RichTextInput
                    value={p}
                    onChange={(val) => {
                      const next = [...draft.whoWeAre.paragraphs];
                      next[idx] = val;
                      setDraft({ ...draft, whoWeAre: { ...draft.whoWeAre, paragraphs: next } });
                    }}
                    rows={3}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h2 className="text-[17px] font-bold text-neutral-900">Ecosystem Section</h2>
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">Title</label>
              <input
                type="text"
                value={draft.ecosystemSection.title}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ecosystemSection: { ...draft.ecosystemSection, title: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
            <RichTextInput
              label="Ecosystem Description"
              value={draft.ecosystemSection.description}
              onChange={(val) =>
                setDraft({
                  ...draft,
                  ecosystemSection: { ...draft.ecosystemSection, description: val },
                })
              }
              rows={3}
            />
          </div>
        </div>
      )}

      {draft && activeTab === 'stats_workflow' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h2 className="text-[17px] font-bold text-neutral-900">Why Choose Us & Red Stats Bar</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">Eyebrow</label>
                <input
                  type="text"
                  value={draft.whyChooseUs.eyebrow}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whyChooseUs: { ...draft.whyChooseUs, eyebrow: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">Title</label>
                <input
                  type="text"
                  value={draft.whyChooseUs.title}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whyChooseUs: { ...draft.whyChooseUs, title: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
            </div>
            <RichTextInput
              label="Why Choose Us Description"
              value={draft.whyChooseUs.description}
              onChange={(val) =>
                setDraft({ ...draft, whyChooseUs: { ...draft.whyChooseUs, description: val } })
              }
              rows={2}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {draft.whyChooseUs.stats.map((stat, idx) => (
                <div key={stat.id} className="rounded-xl border border-neutral-200 p-3 space-y-2">
                  <input
                    type="text"
                    value={stat.value}
                    disabled={Boolean(stat.autoBrandCount)}
                    onChange={(e) => {
                      const next = [...draft.whyChooseUs.stats];
                      next[idx] = { ...stat, value: e.target.value };
                      setDraft({ ...draft, whyChooseUs: { ...draft.whyChooseUs, stats: next } });
                    }}
                    className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[14px] font-bold disabled:bg-neutral-100"
                  />
                  <input
                    type="text"
                    value={stat.label}
                    onChange={(e) => {
                      const next = [...draft.whyChooseUs.stats];
                      next[idx] = { ...stat, label: e.target.value };
                      setDraft({ ...draft, whyChooseUs: { ...draft.whyChooseUs, stats: next } });
                    }}
                    className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[12px]"
                  />
                  <label className="flex items-center gap-2 text-[11px] text-neutral-600">
                    <input
                      type="checkbox"
                      checked={Boolean(stat.autoBrandCount)}
                      onChange={(e) => {
                        const next = [...draft.whyChooseUs.stats];
                        next[idx] = { ...stat, autoBrandCount: e.target.checked };
                        setDraft({ ...draft, whyChooseUs: { ...draft.whyChooseUs, stats: next } });
                      }}
                    />
                    Auto-sync active brands
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h2 className="text-[17px] font-bold text-neutral-900">How It Works Steps</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {draft.workflowSection.steps.map((step, idx) => (
                <div key={step.id} className="rounded-xl border border-neutral-200 p-4 space-y-2.5">
                  <p className="text-[11px] font-extrabold text-[#E51B2A]">STEP {step.step}</p>
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) => {
                      const next = [...draft.workflowSection.steps];
                      next[idx] = { ...step, title: e.target.value };
                      setDraft({
                        ...draft,
                        workflowSection: { ...draft.workflowSection, steps: next },
                      });
                    }}
                    placeholder="Title"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-[13px] font-semibold"
                  />
                  <RichTextInput
                    value={step.description}
                    onChange={(val) => {
                      const next = [...draft.workflowSection.steps];
                      next[idx] = { ...step, description: val };
                      setDraft({
                        ...draft,
                        workflowSection: { ...draft.workflowSection, steps: next },
                      });
                    }}
                    rows={2}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {draft && activeTab === 'page_heroes' && (
        <div className="space-y-5">
          {(['news', 'brands', 'about', 'contact', 'clients'] as const).map((key) => {
            const hero = draft.pageHeroes[key];
            return (
              <div key={key} className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
                <h2 className="text-[16px] font-bold text-neutral-900 capitalize">
                  {key} Page Hero Banner
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                      Eyebrow
                    </label>
                    <input
                      type="text"
                      value={hero.eyebrow}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageHeroes: {
                            ...draft.pageHeroes,
                            [key]: { ...hero, eyebrow: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                      Headline Title
                    </label>
                    <input
                      type="text"
                      value={hero.title}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageHeroes: {
                            ...draft.pageHeroes,
                            [key]: { ...hero, title: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                    />
                  </div>
                </div>
                <RichTextInput
                  label="Subtitle (Supports Bold & Italic)"
                  value={hero.subtitle}
                  onChange={(val) =>
                    setDraft({
                      ...draft,
                      pageHeroes: { ...draft.pageHeroes, [key]: { ...hero, subtitle: val } },
                    })
                  }
                  rows={2}
                />
                <ImageFieldControl
                  label="Hero Banner Photo"
                  value={hero.bannerImageUrl}
                  onChange={(url) =>
                    setDraft({
                      ...draft,
                      pageHeroes: {
                        ...draft.pageHeroes,
                        [key]: { ...hero, bannerImageUrl: url },
                      },
                    })
                  }
                  folder="page-heroes"
                />
              </div>
            );
          })}
        </div>
      )}

      {draft && activeTab === 'about_leadership' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
            <h2 className="text-[17px] font-bold text-neutral-900">About Us — Vision & Mission</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3 rounded-xl border border-neutral-200 p-4">
                <input
                  type="text"
                  value={draft.aboutPage.visionTitle || 'Our Vision'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, visionTitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-[14px] font-bold"
                />
                <RichTextInput
                  label="Vision Text (Supports Bold & Italic)"
                  value={draft.aboutPage.visionBody || ''}
                  onChange={(val) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, visionBody: val },
                    })
                  }
                  rows={4}
                />
              </div>
              <div className="space-y-3 rounded-xl border border-neutral-200 p-4">
                <input
                  type="text"
                  value={draft.aboutPage.missionTitle || 'Our Mission'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, missionTitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-[14px] font-bold"
                />
                <RichTextInput
                  label="Mission Text (Supports Bold & Italic)"
                  value={draft.aboutPage.missionBody || ''}
                  onChange={(val) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, missionBody: val },
                    })
                  }
                  rows={4}
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
            <h2 className="text-[17px] font-bold text-neutral-900">
              Corporate Operating Model & Three Pillars
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Model Eyebrow
                </label>
                <input
                  type="text"
                  value={draft.aboutPage.modelEyebrow}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, modelEyebrow: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Model Title Prefix
                </label>
                <input
                  type="text"
                  value={draft.aboutPage.modelTitlePrefix}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, modelTitlePrefix: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Model Title Highlight (Red)
                </label>
                <input
                  type="text"
                  value={draft.aboutPage.modelTitleHighlight}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, modelTitleHighlight: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
                />
              </div>
            </div>
            <RichTextInput
              label="Operating Model Description"
              value={draft.aboutPage.modelDescription}
              onChange={(val) =>
                setDraft({
                  ...draft,
                  aboutPage: { ...draft.aboutPage, modelDescription: val },
                })
              }
              rows={2}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-neutral-200 p-3.5 space-y-2">
                <input
                  type="text"
                  value={draft.aboutPage.purposeTitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, purposeTitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[13px] font-bold"
                />
                <textarea
                  rows={3}
                  value={draft.aboutPage.purposeBody}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, purposeBody: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[12.5px]"
                />
              </div>
              <div className="rounded-xl border border-neutral-200 p-3.5 space-y-2">
                <input
                  type="text"
                  value={draft.aboutPage.structureTitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, structureTitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[13px] font-bold"
                />
                <textarea
                  rows={3}
                  value={draft.aboutPage.structureBody}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, structureBody: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[12.5px]"
                />
              </div>
              <div className="rounded-xl border border-neutral-200 p-3.5 space-y-2">
                <input
                  type="text"
                  value={draft.aboutPage.standardTitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, standardTitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[13px] font-bold"
                />
                <textarea
                  rows={3}
                  value={draft.aboutPage.standardBody}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      aboutPage: { ...draft.aboutPage, standardBody: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[12.5px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Corporate Journey Paragraphs (One paragraph per line)
              </label>
              <textarea
                rows={4}
                value={(draft.aboutPage.journeyParagraphs ?? []).join('\n')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    aboutPage: {
                      ...draft.aboutPage,
                      journeyParagraphs: e.target.value
                        .split('\n')
                        .filter((line) => line.trim().length > 0),
                    },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-[13px]"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-bold text-neutral-900">Executive Leadership Team</h2>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    aboutPage: {
                      ...draft.aboutPage,
                      teamMembers: [
                        ...draft.aboutPage.teamMembers,
                        {
                          id: `tm-${Date.now()}`,
                          fullName: 'New Leader',
                          title: 'Executive Role',
                          division: '360 Management',
                          photoUrl: '/assets/images/banner-360-leadership.jpg',
                          bio: '',
                          displayOrder: draft.aboutPage.teamMembers.length + 1,
                          isActive: true,
                        },
                      ],
                    },
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 text-[12px] font-semibold hover:border-[#E51B2A] hover:text-[#E51B2A] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Member
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {draft.aboutPage.teamMembers.map((member, idx) => (
                <div key={member.id} className="rounded-xl border border-neutral-200 p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[12px] font-bold text-neutral-500">
                      Member #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          aboutPage: {
                            ...draft.aboutPage,
                            teamMembers: draft.aboutPage.teamMembers.filter((m) => m.id !== member.id),
                          },
                        })
                      }
                      className="text-red-500 text-[11.5px] font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={member.fullName}
                      onChange={(e) => {
                        const next = [...draft.aboutPage.teamMembers];
                        next[idx] = { ...member, fullName: e.target.value };
                        setDraft({
                          ...draft,
                          aboutPage: { ...draft.aboutPage, teamMembers: next },
                        });
                      }}
                      placeholder="Full Name"
                      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-[13px]"
                    />
                    <input
                      type="text"
                      value={member.title}
                      onChange={(e) => {
                        const next = [...draft.aboutPage.teamMembers];
                        next[idx] = { ...member, title: e.target.value };
                        setDraft({
                          ...draft,
                          aboutPage: { ...draft.aboutPage, teamMembers: next },
                        });
                      }}
                      placeholder="Title"
                      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-[13px]"
                    />
                  </div>
                  <RichTextInput
                    label="Bio"
                    value={member.bio || ''}
                    onChange={(val) => {
                      const next = [...draft.aboutPage.teamMembers];
                      next[idx] = { ...member, bio: val };
                      setDraft({
                        ...draft,
                        aboutPage: { ...draft.aboutPage, teamMembers: next },
                      });
                    }}
                    rows={2}
                  />
                  <ImageFieldControl
                    label="Portrait Photo"
                    value={member.photoUrl || ''}
                    onChange={(url) => {
                      const next = [...draft.aboutPage.teamMembers];
                      next[idx] = { ...member, photoUrl: url };
                      setDraft({
                        ...draft,
                        aboutPage: { ...draft.aboutPage, teamMembers: next },
                      });
                    }}
                    folder="team"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {draft && activeTab === 'enquiry_sections' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h2 className="text-[17px] font-bold text-neutral-900">
              Public Contact & Enquiry Form Configuration
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Form Eyebrow
                </label>
                <input
                  type="text"
                  value={draft.enquiryForm.eyebrow}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      enquiryForm: { ...draft.enquiryForm, eyebrow: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Section Heading
                </label>
                <input
                  type="text"
                  value={draft.enquiryForm.heading}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      enquiryForm: { ...draft.enquiryForm, heading: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Card Title
                </label>
                <input
                  type="text"
                  value={draft.enquiryForm.cardTitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      enquiryForm: { ...draft.enquiryForm, cardTitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Submit Button Label
                </label>
                <input
                  type="text"
                  value={draft.enquiryForm.submitLabel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      enquiryForm: { ...draft.enquiryForm, submitLabel: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Card Subtitle
                </label>
                <input
                  type="text"
                  value={draft.enquiryForm.cardSubtitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      enquiryForm: { ...draft.enquiryForm, cardSubtitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Enquiry Recipient Email
                </label>
                <input
                  type="email"
                  value={draft.enquiryForm.recipientEmail}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      enquiryForm: { ...draft.enquiryForm, recipientEmail: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Service / Requirement Dropdown Options (One per line)
                </label>
                <textarea
                  rows={5}
                  value={(draft.enquiryForm.requirementOptions ?? []).join('\n')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      enquiryForm: {
                        ...draft.enquiryForm,
                        requirementOptions: e.target.value
                          .split('\n')
                          .filter((line) => line.trim().length > 0),
                      },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13px]"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h2 className="text-[17px] font-bold text-neutral-900">
              Clients & Feedbacks Section Headings
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Clients Heading Prefix
                </label>
                <input
                  type="text"
                  value={draft.clientsSection.headingPrefix}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      clientsSection: { ...draft.clientsSection, headingPrefix: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Clients Heading Highlight (Red)
                </label>
                <input
                  type="text"
                  value={draft.clientsSection.headingHighlight}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      clientsSection: { ...draft.clientsSection, headingHighlight: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Feedbacks Section Title
                </label>
                <input
                  type="text"
                  value={draft.feedbacksSection.title}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      feedbacksSection: { ...draft.feedbacksSection, title: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {draft && activeTab === 'contact_whatsapp' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h2 className="text-[17px] font-bold text-neutral-900">Corporate Contact, Hours & Footer</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Company Display Name
                </label>
                <input
                  type="text"
                  value={draft.company.name}
                  onChange={(e) =>
                    setDraft({ ...draft, company: { ...draft.company, name: e.target.value } })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Website Origin (Used in Sitemap & Canonical SEO)
                </label>
                <input
                  type="url"
                  value={draft.company.siteOrigin}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      company: { ...draft.company, siteOrigin: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Corporate Email
                </label>
                <input
                  type="email"
                  value={draft.company.email}
                  onChange={(e) =>
                    setDraft({ ...draft, company: { ...draft.company, email: e.target.value } })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={draft.company.phone}
                  onChange={(e) =>
                    setDraft({ ...draft, company: { ...draft.company, phone: e.target.value } })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Office Address
                </label>
                <input
                  type="text"
                  value={draft.company.address}
                  onChange={(e) =>
                    setDraft({ ...draft, company: { ...draft.company, address: e.target.value } })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Legal Entity Name
                </label>
                <input
                  type="text"
                  value={draft.company.legalName}
                  onChange={(e) =>
                    setDraft({ ...draft, company: { ...draft.company, legalName: e.target.value } })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Office Hours
                </label>
                <input
                  type="text"
                  value={draft.company.officeHours}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      company: { ...draft.company, officeHours: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Brand Tagline
                </label>
                <input
                  type="text"
                  value={draft.company.tagline}
                  onChange={(e) =>
                    setDraft({ ...draft, company: { ...draft.company, tagline: e.target.value } })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Footer Copyright Text
                </label>
                <input
                  type="text"
                  value={draft.company.copyrightText}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      company: { ...draft.company, copyrightText: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-bold text-neutral-900">WhatsApp Floating Widget</h2>
              <label className="inline-flex items-center gap-2 text-[13px] font-semibold">
                <input
                  type="checkbox"
                  checked={draft.whatsapp.enabled}
                  onChange={(e) =>
                    setDraft({ ...draft, whatsapp: { ...draft.whatsapp, enabled: e.target.checked } })
                  }
                />
                Enabled
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  WhatsApp Phone (Digits Only)
                </label>
                <input
                  type="text"
                  value={draft.whatsapp.phoneNumber}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whatsapp: { ...draft.whatsapp, phoneNumber: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                  Default Prefill Message
                </label>
                <input
                  type="text"
                  value={draft.whatsapp.prefillMessage}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whatsapp: { ...draft.whatsapp, prefillMessage: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1">
                Animated Speech Bubbles (One per line)
              </label>
              <textarea
                rows={4}
                value={draft.whatsapp.bubbles.join('\n')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    whatsapp: {
                      ...draft.whatsapp,
                      bubbles: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                    },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-[13.5px]"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-bold text-neutral-900">Social Media Links</h2>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    socials: [
                      ...draft.socials,
                      {
                        id: `soc-${Date.now()}`,
                        platform: 'linkedin',
                        label: 'LinkedIn',
                        href: 'https://linkedin.com',
                        enabled: true,
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-300 text-[12px] font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Social Link
              </button>
            </div>
            <div className="space-y-2.5">
              {draft.socials.map((soc, idx) => (
                <div
                  key={soc.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center rounded-xl border border-neutral-200 p-3"
                >
                  <select
                    value={soc.platform}
                    onChange={(e) => {
                      const next = [...draft.socials];
                      next[idx] = { ...soc, platform: e.target.value as SocialPlatform };
                      setDraft({ ...draft, socials: next });
                    }}
                    className="md:col-span-3 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[12.5px]"
                  >
                    <option value="linkedin">LinkedIn</option>
                    <option value="facebook">Facebook</option>
                    <option value="instagram">Instagram</option>
                    <option value="youtube">YouTube</option>
                    <option value="twitter">X / Twitter</option>
                    <option value="tiktok">TikTok</option>
                    <option value="website">Website</option>
                  </select>
                  <input
                    type="text"
                    value={soc.label}
                    onChange={(e) => {
                      const next = [...draft.socials];
                      next[idx] = { ...soc, label: e.target.value };
                      setDraft({ ...draft, socials: next });
                    }}
                    className="md:col-span-3 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[12.5px]"
                  />
                  <input
                    type="url"
                    value={soc.href}
                    onChange={(e) => {
                      const next = [...draft.socials];
                      next[idx] = { ...soc, href: e.target.value };
                      setDraft({ ...draft, socials: next });
                    }}
                    className="md:col-span-4 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[12.5px]"
                  />
                  <div className="md:col-span-2 flex items-center justify-end gap-2">
                    <label className="text-[11px] flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={soc.enabled}
                        onChange={(e) => {
                          const next = [...draft.socials];
                          next[idx] = { ...soc, enabled: e.target.checked };
                          setDraft({ ...draft, socials: next });
                        }}
                      />
                      On
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          socials: draft.socials.filter((s) => s.id !== soc.id),
                        })
                      }
                      className="text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
};
export default AdminSitePagesPage;
