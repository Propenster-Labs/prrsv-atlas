"use client";

interface CitationLink {
  url: string;
  label: string;
}

interface Citation {
  id: string;
  badge: string;
  title: string;
  role: string;
  references: string[];
  links: CitationLink[];
}

const CITATIONS: Citation[] = [
  {
    id: "nextclade",
    badge: "Phylogenetics & QC",
    title: "Nextclade & PRRSV-2 ORF5 Lineage Dataset",
    role: "Automated PRRSV-2 ORF5 clade/lineage assignment, alignment, and sequence quality control (ISU VDL dataset: community/isuvdl/mazeller/prrsv2/orf5/yimim2023).",
    references: [
      "Aksamentov, I., Roemer, C., Hodcroft, E. B., & Neher, R. A. (2021). Nextclade: clade assignment, mutation calling and quality control for viral genomes. Journal of Open Source Software, 6(67), 3773.",
      "Yim-im, W., Anderson, T. K., Paploski, I. A. D., VanderWaal, K., Gauger, P., Krueger, K., Shi, M., Main, R., & Zhang, J. (2023). Refining PRRSV-2 genetic classification based on global ORF5 sequences and investigation of their geographic distributions and temporal changes. Microbiology Spectrum, 11(6), e02916-23.",
    ],
    links: [
      { url: "https://clades.nextstrain.org/", label: "clades.nextstrain.org" },
      { url: "https://doi.org/10.21105/joss.03773", label: "doi:10.21105/joss.03773" },
      { url: "https://doi.org/10.1128/spectrum.02916-23", label: "doi:10.1128/spectrum.02916-23" },
    ],
  },
  {
    id: "prrs-loom",
    badge: "Fine-Scale Variants",
    title: "PRRS-Loom (PRRSV-2 Variant Classification)",
    role: "Dynamic fine-scale PRRSV-2 ORF5 variant nomenclature run alongside Nextclade lineages using the published random-forest classifiers.",
    references: [
      "VanderWaal, K., Pamornchainavakul, N., Kikuti, M., Zhang, J., Zeller, M., Trevisan, G., Rossow, S., Schwartz, M., Linhares, D. C. L., Holtkamp, D. J., Herrera da Silva, J. P., Corzo, C. A., Baker, J. P., Anderson, T. K., Makau, D. N., & Paploski, I. A. D. (2025). PRRSV-2 variant classification: a dynamic nomenclature for enhanced monitoring and surveillance. mSphere, 10(2), e00709-24.",
    ],
    links: [
      { url: "https://doi.org/10.1128/msphere.00709-24", label: "doi:10.1128/msphere.00709-24" },
      { url: "https://github.com/kvanderwaal/prrsv2_classification", label: "github.com/kvanderwaal/prrsv2_classification" },
    ],
  },
  {
    id: "genbank",
    badge: "Sequence Repository",
    title: "NCBI GenBank",
    role: "Public accession-level U.S. PRRSV-2 ORF5 amplicons and genome-extracted ORF5 sequences with collection metadata (2000–present).",
    references: [
      "Sayers, E. W., Cavanaugh, M., Clark, K., Pruitt, K. D., Sherry, S. T., Yankie, L., & Karsch-Mizrachi, I. (2024). GenBank 2024 Update. Nucleic Acids Research, 52(D1), D134–D137.",
    ],
    links: [
      { url: "https://doi.org/10.1093/nar/gkad903", label: "doi:10.1093/nar/gkad903" },
      { url: "https://www.ncbi.nlm.nih.gov/genbank/", label: "ncbi.nlm.nih.gov/genbank" },
    ],
  },
];

export default function AtlasFooter() {
  return (
    <footer className="border-t border-[var(--border-default)] pt-6 pb-8 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
          Data Sources &amp; Classification Methods
        </h2>
        <p className="text-xs text-[var(--ink-muted)]">
          Public NCBI GenBank ORF5 records · Dual classification
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {CITATIONS.map((c) => (
          <article
            key={c.id}
            className="surface-card flex flex-col justify-between rounded-xl border p-4 shadow-xs"
          >
            <div className="space-y-2">
              <span className="inline-block rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] ring-1 ring-[var(--border-default)]">
                {c.badge}
              </span>
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                {c.title}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {c.role}
              </p>
              <div className="space-y-1.5 pt-0.5">
                {c.references.map((ref) => (
                  <p
                    key={ref}
                    className="text-[11px] leading-relaxed text-[var(--ink-muted)]"
                  >
                    {ref}
                  </p>
                ))}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-[var(--border-default)] pt-2">
              {c.links.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-teal-800 hover:underline dark:text-teal-300"
                >
                  <span>{link.label}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              ))}
            </div>
          </article>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-4 text-xs text-[var(--ink-muted)]">
        <p>
          Part of the genomic surveillance suite by{" "}
          <a
            href="https://propenster.me/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-teal-800 hover:underline dark:text-teal-300"
          >
            Propenster Labs ↗
          </a>
        </p>
        <div className="flex items-center gap-4">
          <a
            href="https://propenster.me/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[var(--ink-primary)] hover:underline"
          >
            propenster.me
          </a>
          <a
            href="https://github.com/propenster"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[var(--ink-primary)] hover:underline"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
