export const categories = [
  ['watches', 'Watches'],
  ['jewellery', 'Jewellery'],
  ['eyewear', 'Eyewear'],
  ['leather', 'Leather Goods'],
];

const mm = ['38mm', '40mm', '42mm'];
const rings = ['Size 5', 'Size 6', 'Size 7', 'Size 8'];
const one = ['One size'];

// slug, category, name, price, compare-at price, featured, options, description, specs
export const products = [
  ['chronograph-elite', 'watches', 'Aura Chronograph Elite', 2499, null, 1, mm, 'A polished titanium case, scratch-resistant sapphire crystal and a self-winding movement you can watch through the exhibition case back. Our flagship chronograph.', { Case: 'Titanium', Movement: 'Automatic chronograph', Crystal: 'Sapphire', Strap: 'Rubber', 'Water resistance': '100 m' }],
  ['midnight-field', 'watches', 'Midnight Field', 890, null, 1, mm, 'Black dial, black case, black leather. A field watch stripped back to what you need to read the time in any light.', { Case: 'Blackened steel', Movement: 'Automatic', Crystal: 'Sapphire', Strap: 'Black leather', 'Water resistance': '100 m' }],
  ['harbour-nato', 'watches', 'Harbour NATO', 420, 495, 0, mm, 'A slim gold-tone case on a hard-wearing woven strap. Dress it up, or take it out on the water.', { Case: 'Gold-tone steel', Movement: 'Quartz', Crystal: 'Mineral', Strap: 'Woven nylon', 'Water resistance': '50 m' }],
  ['ivory-slim', 'watches', 'Ivory Slim', 380, null, 0, ['36mm', '40mm'], 'Twelve markers, two hands and nothing else. A thin case that disappears under a cuff.', { Case: 'Rose-tone steel', Movement: 'Quartz', Crystal: 'Mineral', Strap: 'Taupe suede', 'Water resistance': '30 m' }],
  ['rose-classic', 'watches', 'Rosé Classic Chronograph', 1180, null, 1, mm, 'A warm rosé dial with three sub-registers, framed by a softly rounded case and a stitched leather strap.', { Case: 'Rose-tone steel', Movement: 'Quartz chronograph', Crystal: 'Sapphire', Strap: 'Brown leather', 'Water resistance': '30 m' }],
  ['panda-chronograph', 'watches', 'Panda Chronograph', 1650, 1890, 1, mm, 'High-contrast sub-dials and a tachymeter bezel, borrowed from the racing chronographs of the seventies.', { Case: 'Brushed steel', Movement: 'Mechanical chronograph', Crystal: 'Sapphire', Strap: 'Dark brown leather', 'Water resistance': '50 m' }],
  ['regent-blue', 'watches', 'Regent Blue', 1420, null, 0, ['40mm', '42mm'], 'A sunburst blue dial that shifts from navy to electric as it catches the light, with applied gold-tone markers.', { Case: 'Polished steel', Movement: 'Automatic', Crystal: 'Domed sapphire', Strap: 'Navy leather', 'Water resistance': '50 m' }],
  ['ember-bronze', 'watches', 'Ember Bronze', 980, null, 0, ['42mm', '44mm'], 'A knurled bronze-tone case and tonal dial. Big on the wrist and easy to wear.', { Case: 'Bronze-tone steel', Movement: 'Quartz chronograph', Crystal: 'Mineral', Strap: 'Bronze-tone steel', 'Water resistance': '50 m' }],
  ['gilded-mesh', 'watches', 'Gilded Mesh', 760, null, 0, ['32mm', '36mm'], 'A silver-white textured dial on a fine woven bracelet that drapes like fabric.', { Case: 'Gold-tone steel', Movement: 'Quartz', Crystal: 'Mineral', Strap: 'Gold-tone mesh', 'Water resistance': '30 m' }],
  ['heritage-pocket', 'watches', 'Heritage Pocket Watch', 640, null, 0, one, 'Roman numerals, blued hands and a small seconds dial. Hand-wound, on a matching chain.', { Case: 'Aged steel', Movement: 'Hand-wound', Crystal: 'Mineral', Chain: '35 cm' }],
  ['summit-field', 'watches', 'Summit Field', 520, null, 0, mm, 'Large numerals, a matte navy case and a tan strap that gets better with every scratch.', { Case: 'Matte navy steel', Movement: 'Quartz', Crystal: 'Mineral', Strap: 'Tan leather', 'Water resistance': '100 m' }],
  ['tide-diver', 'watches', 'Tide Diver', 3150, null, 1, ['42mm', '44mm'], 'A proper dive watch: unidirectional bezel, orange accents you can find in the dark, and a solid steel bracelet.', { Case: 'Steel', Movement: 'Automatic chronograph', Crystal: 'Sapphire', Strap: 'Steel bracelet', 'Water resistance': '300 m' }],
  ['pure-one', 'watches', 'Pure One', 290, 340, 0, one, 'An all-white hybrid that keeps its screen dark until you ask for it. Quiet by design.', { Case: 'White polymer', Movement: 'Digital', Strap: 'White silicone', 'Water resistance': '50 m' }],
  ['halo-ring', 'jewellery', 'Halo Ring', 3200, null, 1, rings, 'A round centre stone in a rose halo, on a split band set with smaller stones.', { Metal: '18k white and rose gold', Setting: 'Halo, split shank' }],
  ['knot-hoops', 'jewellery', 'Knot Hoops', 480, null, 1, one, 'Small hoops with a twisted rope profile. Light enough to forget you are wearing them.', { Metal: 'Gold vermeil', Closure: 'Hinged' }],
  ['curb-bracelet', 'jewellery', 'Curb Link Bracelet', 620, null, 0, ['17 cm', '19 cm'], 'Rounded curb links with real weight. Wear one, or stack three.', { Metal: 'Gold vermeil', Closure: 'Lobster clasp' }],
  ['pearl-strand', 'jewellery', 'Pearl Strand', 890, null, 0, ['42 cm', '45 cm'], 'Evenly matched round pearls, individually knotted, with a pavé ball clasp.', { Pearl: 'Freshwater', Clasp: 'Pavé, sterling silver' }],
  ['sapphire-drops', 'jewellery', 'Sapphire Drop Earrings', 1950, null, 1, one, 'Deep blue pear-cut stones framed in baguettes. Made for evenings that run late.', { Metal: '18k white gold', Stone: 'Blue sapphire', Closure: 'Post' }],
  ['eternity-bracelet', 'jewellery', 'Eternity Bracelet', 2400, 2750, 0, ['16 cm', '18 cm'], 'Open pavé links with a larger stone at the centre of each. It moves, and it catches everything.', { Metal: '18k white gold', Closure: 'Box clasp with safety' }],
  ['lagoon-pendant', 'jewellery', 'Lagoon Pendant', 340, null, 0, one, 'A faceted teal stone on a fine antiqued chain, with room to layer.', { Metal: 'Brass, antiqued', Chain: '50 cm' }],
  ['layered-chain', 'jewellery', 'Layered Chain Necklace', 290, null, 0, one, 'Two fine chains, one clasp, no tangles. A small pendant sits on the longer strand.', { Metal: 'Gold vermeil', Chain: '40 and 46 cm' }],
  ['pave-bangle', 'jewellery', 'Pavé Twist Bangle', 1280, null, 0, ['Small', 'Medium'], 'Interlaced rose-tone bands covered in pavé stones. Hinged, so it closes flush.', { Metal: '18k rose gold', Closure: 'Hinged with safety' }],
  ['round-wire-sunglasses', 'eyewear', 'Round Wire Sunglasses', 260, null, 1, one, 'Featherweight wire frames with deep green lenses and adjustable nose pads.', { Frame: 'Gold-tone steel', Lens: 'Green, UV400', Width: '140 mm' }],
  ['amber-sunglasses', 'eyewear', 'Amber Sunglasses', 230, 275, 0, one, 'Clear champagne acetate with warm amber lenses. Best after four in the afternoon.', { Frame: 'Acetate', Lens: 'Amber, UV400', Width: '144 mm' }],
  ['classic-sunglasses', 'eyewear', 'Classic Black Sunglasses', 210, null, 0, one, 'The shape that suits nearly everyone, in glossy black with dark grey lenses.', { Frame: 'Acetate', Lens: 'Grey, UV400', Width: '146 mm' }],
  ['bifold-wallet', 'leather', 'Bifold Wallet', 145, null, 1, one, 'Oiled leather that marks, softens and darkens with use. Six card slots and a full-length note sleeve.', { Leather: 'Vegetable-tanned cowhide', Slots: '6 cards', Size: '11 x 9 cm' }],
  ['bridle-belt', 'leather', 'Bridle Belt', 165, null, 0, ['S', 'M', 'L', 'XL'], 'Thick bridle leather, a solid buckle and stitching that will outlast your jeans.', { Leather: 'Bridle leather', Buckle: 'Solid steel', Width: '35 mm' }],
  ['scarlet-top-handle', 'leather', 'Scarlet Top Handle', 1390, null, 1, one, 'A structured top-handle bag in scarlet calfskin, with a detachable strap.', { Leather: 'Smooth calfskin', Lining: 'Suede', Size: '26 x 20 x 12 cm' }],
  ['woven-top-handle', 'leather', 'Woven Top Handle', 1240, 1450, 0, one, 'A smooth leather flap over a hand-woven body, in burnt orange.', { Leather: 'Woven calfskin', Lining: 'Cotton twill', Size: '25 x 21 x 13 cm' }],
  ['city-backpack', 'leather', 'City Backpack', 320, null, 0, one, 'Clean lines outside, a padded laptop sleeve inside. Leather trim where it takes the wear.', { Body: 'Waxed canvas, leather trim', Capacity: '18 L', Laptop: 'Up to 15 inch' }],
];

// slug, title, photo, summary, body ("## " starts a heading, a blank line starts a paragraph). Oldest first.
export const posts = [
  ['how-to-care-for-leather', 'How to care for leather', '/images/site/leather.jpg', 'Three small habits that keep a wallet, belt or bag looking better at year ten than on day one.', `Good leather does not need much. It needs a little, often.

## Keep it dry, but not too dry
Wipe rain off with a soft cloth and let the piece dry in open air. Radiators and hairdryers pull out the oils that keep leather supple.

## Feed it twice a year
Use a small amount of neutral conditioner. Test it on a hidden spot first, because most conditioners darken leather slightly.

## Let it rest
Empty your bag between uses and store it upright, stuffed with plain paper. Plastic traps moisture, so use a cotton bag instead.`],
  ['choosing-a-case-size', 'Choosing a watch size that suits you', '/images/site/wrist.jpg', 'The number on the box matters less than you think. Here is what to measure instead.', `Case size is measured across the dial, and it is only half the story.

## Start with your wrist
Wrap a tape measure just above the wrist bone. Under 16 cm, look at 36 to 38 mm. Between 16 and 18 cm, 38 to 41 mm sits well. Above 18 cm, you can wear 42 mm and up.

## Then check lug to lug
The distance between the tips of the lugs decides whether a watch overhangs. If the lugs reach past the edges of your wrist, go down a size.

## Think about the dial
A pale dial with a thin bezel looks larger than a dark one of the same width.`],
  ['how-to-layer-necklaces', 'How to layer necklaces without the tangle', '/images/products/layered-chain-1.jpg', 'Length, weight and one simple rule.', `Layering looks casual. The trick is that each chain has its own space.

## Leave a gap
Keep at least 5 cm between lengths. A 40 cm chain with a 46 cm chain is an easy first pair.

## Mix the weight
Put the finest chain at the top and let the heavier one, or the one with a pendant, sit lowest.

## Put them on in order
Fasten the shortest first and take it off last. Store chains hanging, or closed and flat.`],
  ['automatic-or-quartz', 'Automatic or quartz: which should you buy?', '/images/site/watches.jpg', 'One is a small machine. The other is simply right. Both are good answers.', `This is the first question most people ask us, and there is no wrong choice.

## Quartz
A battery and a quartz crystal keep the time. It is accurate to a few seconds a month, needs a new battery every few years and costs less. Choose it if you want to put a watch on and forget about it.

## Automatic
A weighted rotor winds the watch as you move. It gains or loses a few seconds a day, stops if you leave it in a drawer, and needs a service every five years or so. Choose it if you like the idea of wearing something mechanical.

## Our advice
If you own one watch, start with whichever you will enjoy looking at. You will wear it more.`],
];
