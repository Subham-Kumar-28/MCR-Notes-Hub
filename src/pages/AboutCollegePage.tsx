import React, { useState } from 'react';
import { Building2, Expand, ExternalLink, Globe, Info, MapPin } from 'lucide-react';
import { CAMPUS_PHOTOS } from '../data/campusPhotos';
import { CampusGalleryLightbox } from '../components/CampusGalleryLightbox';

const COLLEGE_ADDRESS =
  'Marwari College, Near Swami Vivekanand Sarovar, Lake Road, Hindpiri, Ranchi, Jharkhand – 834001, India.';
const MAPS_LINK =
  'https://www.google.com/maps/search/?api=1&query=Marwari+College+Near+Swami+Vivekanand+Sarovar+Lake+Road+Hindpiri+Ranchi+Jharkhand+834001+India';
const MAPS_EMBED_URL =
  'https://maps.google.com/maps?q=Marwari%20College%20Lake%20Road%20Hindpiri%20Ranchi%20Jharkhand%20834001&t=&z=16&ie=UTF8&iwloc=&output=embed';
const OFFICIAL_WEBSITE = 'https://www.marwaricollegeranchi.ac.in/';

export const AboutCollegePage: React.FC = () => {
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      {/* Header */}
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-cyan-400">
          Campus &amp; Institution Profile
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-5xl">
          Marwari College, Ranchi
        </h1>
        <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
          Location, official portal links, and real campus photographs for students of Marwari College, Ranchi, Jharkhand.
        </p>
      </div>

      {/* Real Campus Photographs Gallery */}
      <section aria-label="Marwari College campus photo gallery" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white sm:text-2xl">
              Campus &amp; Event Photo Gallery
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Click any photograph to view it full screen.
            </p>
          </div>
          <span className="font-mono-num text-xs font-medium text-indigo-600 dark:text-cyan-400">
            {CAMPUS_PHOTOS.length} Photographs
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAMPUS_PHOTOS.map((photo, index) => (
            <figure
              key={photo.id}
              className="group overflow-hidden rounded-3xl glass-surface-elevated p-3 space-y-2.5 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <button
                type="button"
                onClick={() => setActivePhotoIndex(index)}
                aria-label={`Open full view of ${photo.title}`}
                className="relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              >
                {!failedIds[photo.id] ? (
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedIds((prev) => ({ ...prev, [photo.id]: true }))
                    }
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-indigo-950 to-slate-950 p-6 text-center">
                    <Building2 className="h-12 w-12 text-cyan-400" />
                    <p className="mt-3 font-display text-base font-bold text-white">
                      {photo.title}
                    </p>
                  </div>
                )}
                <span className="pointer-events-none absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950/65 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                  <Expand className="h-4 w-4" />
                </span>
              </button>
              <figcaption className="px-2 pb-1 space-y-0.5">
                <p className="font-display text-sm font-bold text-slate-950 dark:text-white">
                  {photo.title}
                </p>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {photo.caption}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Introduction & Verified Official Information */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl glass-surface p-7 space-y-3">
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
              College Introduction
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Marwari College, Ranchi is located beside Swami Vivekanand Sarovar on Lake Road in Hindpiri, Ranchi, Jharkhand. Students across Science, Information Technology, Artificial Intelligence &amp; Machine Learning, Commerce, and Arts &amp; Humanities pursue undergraduate and academic programs here.
            </p>
          </section>

          <section className="rounded-2xl glass-surface p-7 space-y-3">
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
              College History &amp; Official Information
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
              To uphold strict factual accuracy and avoid unverified claims, MCR Notes Hub does not fabricate institutional history, accreditation details, or official circulars. Students seeking the college&apos;s verified institutional history, academic calendar, admissions guidelines, and official notices should consult the official college website directly.
            </p>
            <div className="pt-2">
              <a
                href={OFFICIAL_WEBSITE}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                <Globe className="h-4 w-4" />
                Visit Official College Website
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </section>
        </div>

        {/* Official Address & Contact Reference Card */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl glass-surface-elevated p-7 space-y-5">
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
              Official Address &amp; Links
            </h2>

            <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 shrink-0 mt-0.5 text-cyan-500" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">Campus Address</p>
                  <p className="mt-1 leading-relaxed">{COLLEGE_ADDRESS}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Globe className="h-5 w-5 shrink-0 mt-0.5 text-violet-500" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">Official Website</p>
                  <a
                    href={OFFICIAL_WEBSITE}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1.5 text-indigo-600 dark:text-cyan-400 hover:underline break-all"
                  >
                    www.marwaricollegeranchi.ac.in
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 shrink-0 mt-0.5 text-emerald-500" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">College Contact Directory</p>
                  <p className="mt-1 leading-relaxed">
                    Official department telephone numbers, office hours, and administrative contacts are published on the official Marwari College, Ranchi portal.
                  </p>
                </div>
              </div>
            </div>

            <a
              href={MAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Open Location in Google Maps
              <ExternalLink className="h-4 w-4" />
            </a>
          </section>
        </div>
      </div>

      {/* Embedded Google Map */}
      <section className="rounded-3xl glass-surface-elevated p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
            Campus Location Map
          </h2>
          <a
            href={MAPS_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
          >
            Get Directions
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
          <iframe
            title="Marwari College, Ranchi Google Map"
            src={MAPS_EMBED_URL}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-[360px] w-full border-0"
          />
        </div>
      </section>

      <CampusGalleryLightbox
        photos={CAMPUS_PHOTOS}
        activeIndex={activePhotoIndex}
        onClose={() => setActivePhotoIndex(null)}
        onChangeIndex={setActivePhotoIndex}
      />
    </div>
  );
};
