import { Link } from 'react-router-dom';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import { ArtisanImage } from '../components/ArtisanImage';
import { IMAGES } from '../data/catalog';

const MILESTONES = [
  {
    year: '2014',
    title: 'The First Buttercream Batch',
    copy: 'Sonali began distilling organic rosewater and baking small-batch sponge cakes for intimate neighborhood gatherings.',
  },
  {
    year: '2018',
    title: 'The Botanical Studio Opens',
    copy: 'We united pastry architecture with a dedicated in-house floral studio, pairing freshly cut stems with every celebration tier.',
  },
  {
    year: '2024',
    title: 'The Sensory Gallery',
    copy: 'Over 4,500 bespoke confections crafted with seasonal stone-milled flours, Valrhona cacao, and local farm blooms.',
  },
];

export function OurStoryPage() {
  return (
    <div className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-16 pb-28 md:pb-16 space-y-20">
      {/* Editorial Story Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
        <div className="lg:col-span-6 space-y-6">
          <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold block">
            Est. 2014 · Our Heritage
          </span>
          <h1 className="font-serif text-4xl md:text-6xl text-on-surface leading-[1.05]">
            Crafted with <span className="italic text-primary">Flour &amp; Soul.</span>
          </h1>
          <p className="text-on-surface-variant text-base leading-relaxed">
            From a sunlit home kitchen to our sensory atelier, Sonali Cakes was founded on a quiet
            conviction: a celebration cake should feel like an heirloom botanical artwork — honest in
            ingredients, restrained in sweetness, and unforgettable in form.
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link
              to="/shop"
              className="px-7 py-3.5 bg-primary text-on-primary rounded-xl font-semibold text-sm shadow-lg"
            >
              Explore Confections
            </Link>
            <Link
              to="/custom-orders"
              className="px-7 py-3.5 bg-secondary-container text-on-secondary-container rounded-xl font-semibold text-sm"
            >
              Commission a Cake
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-4">
          <div className="h-72 md:h-96 rounded-[2rem] overflow-hidden mt-8 bg-surface-container-low shadow-lg">
            <ArtisanImage
              src={IMAGES.wildBerryElderflower}
              alt="Wild Berry Elderflower studio cake"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="h-72 md:h-96 rounded-[2rem] overflow-hidden bg-surface-container-low shadow-lg">
            <ArtisanImage
              src={IMAGES.meadowArrangement}
              alt="Botanical floral bouquet"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Studio Milestones */}
      <section className="bg-surface-container-low rounded-[2.5rem] p-8 md:p-14">
        <h2 className="font-serif text-3xl md:text-4xl text-on-surface mb-10 text-center">
          Ten Years of Edible Artistry
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {MILESTONES.map((m) => (
            <div key={m.year} className="bg-surface-container-lowest rounded-2xl p-6 editorial-shadow">
              <span className="font-serif italic text-3xl text-primary tabular-nums block mb-2">
                {m.year}
              </span>
              <h3 className="font-serif text-xl text-on-surface mb-2">{m.title}</h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">{m.copy}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Studio Demand & Insights Charts */}
      <AnalyticsCharts />
    </div>
  );
}
