import { lazy, Suspense, useMemo, useState } from 'react';
import { ShopLocked, ShopPreview } from './CommercePages';

const NearbySpots = lazy(() => import('./NearbySpotsMapbox'));

type Ingredient = { amount: number; unit: string; name: string };
type DrinkType = 'Smoothie' | 'Juice' | 'Tea';
type WellnessGoal = 'Blood pressure support' | 'Fat loss support' | 'Gut health' | 'Muscle building' | 'Energy' | 'Skin' | 'Calm mind';
type Recipe = {
  id: string;
  title: string;
  deck: string;
  type?: DrinkType;
  category: string;
  time: number;
  image: string;
  imageAlt: string;
  servings: number;
  ingredients: Ingredient[];
  steps: string[];
};

type RecipeEditorial = {
  goal: WellnessGoal;
  calories: string;
  frequency: string;
  story: string;
  ingredientNotes: string[];
  bodyConnection: string;
  qualityNotes: string;
  caution: string;
  swaps: string[];
};

const recipes: Recipe[] = [
  { id: 'sunrise', title: 'The slow morning', deck: 'Peach, orange & a little ginger', category: 'Bright', time: 5, image: 'https://images.unsplash.com/photo-1505252585461-04db1eb84625?auto=format&fit=crop&w=1000&q=85', imageAlt: 'Fresh fruit and a bright breakfast table', servings: 2, ingredients: [{ amount: 1, unit: 'cup', name: 'frozen peaches' }, { amount: 1, unit: 'whole', name: 'orange, peeled' }, { amount: 0.5, unit: 'cup', name: 'plain yogurt' }, { amount: 0.5, unit: 'teaspoon', name: 'fresh ginger, grated' }, { amount: 0.5, unit: 'cup', name: 'cold water' }], steps: ['Add the peaches, orange, yogurt, ginger, and water to a blender.', 'Blend until smooth, adding a splash more water if you like it thinner.', 'Pour into chilled glasses and enjoy right away.'] },
  { id: 'green', title: 'Garden at noon', deck: 'Spinach, pear & lime', category: 'Green', time: 7, image: 'https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A green smoothie in a clear glass', servings: 2, ingredients: [{ amount: 1, unit: 'cup', name: 'baby spinach' }, { amount: 1, unit: 'whole', name: 'ripe pear, cored' }, { amount: 0.5, unit: 'whole', name: 'banana' }, { amount: 0.75, unit: 'cup', name: 'oat milk' }, { amount: 0.5, unit: 'whole', name: 'lime, juiced' }], steps: ['Rinse the spinach and add it to the blender first.', 'Add pear, banana, oat milk, and lime juice.', 'Blend until silky. Taste and add more lime if you like.'] },
  { id: 'berry', title: 'Berry after rain', deck: 'Blueberries, oats & vanilla', category: 'Slow start', time: 6, image: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A berry smoothie topped with fresh fruit', servings: 2, ingredients: [{ amount: 1, unit: 'cup', name: 'frozen blueberries' }, { amount: 0.5, unit: 'cup', name: 'rolled oats' }, { amount: 1, unit: 'cup', name: 'milk of choice' }, { amount: 0.5, unit: 'teaspoon', name: 'vanilla extract' }, { amount: 1, unit: 'tablespoon', name: 'maple syrup' }], steps: ['For a smoother texture, soak the oats in milk for five minutes.', 'Add everything to the blender and blend until creamy.', 'Pour into glasses and top with a few extra blueberries.'] },
  { id: 'tropical', title: 'Somewhere warm', deck: 'Pineapple, coconut & mint', category: 'Bright', time: 5, image: 'https://images.unsplash.com/photo-1505252585461-04db1eb84625?auto=format&fit=crop&w=1000&q=85', imageAlt: 'Fresh tropical fruit on a breakfast table', servings: 2, ingredients: [{ amount: 1, unit: 'cup', name: 'frozen pineapple' }, { amount: 0.5, unit: 'cup', name: 'coconut milk' }, { amount: 0.5, unit: 'cup', name: 'plain yogurt' }, { amount: 4, unit: 'leaves', name: 'fresh mint' }, { amount: 0.5, unit: 'whole', name: 'lime, juiced' }], steps: ['Add pineapple, coconut milk, yogurt, mint, and lime to a blender.', 'Blend until thick and smooth.', 'Pour cold and finish with a mint leaf.'] },
  { id: 'cocoa', title: 'A little cocoa', deck: 'Banana, cacao & almond', category: 'Slow start', time: 6, image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A chocolate smoothie in a glass', servings: 2, ingredients: [{ amount: 1, unit: 'whole', name: 'frozen banana' }, { amount: 1, unit: 'tablespoon', name: 'unsweetened cocoa' }, { amount: 1, unit: 'cup', name: 'almond milk' }, { amount: 1, unit: 'tablespoon', name: 'almond butter' }, { amount: 0.25, unit: 'teaspoon', name: 'cinnamon' }], steps: ['Break the frozen banana into chunks.', 'Blend with cocoa, almond milk, almond butter, and cinnamon.', 'Adjust with extra milk until it pours the way you like.'] },
  { id: 'beet', title: 'Ruby hour', deck: 'Strawberry, beet & lemon', category: 'Green', time: 8, image: 'https://images.unsplash.com/photo-1556881286-fc6915169721?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A pink smoothie with fresh berries', servings: 2, ingredients: [{ amount: 1, unit: 'cup', name: 'strawberries' }, { amount: 0.5, unit: 'cup', name: 'cooked beet, chilled' }, { amount: 0.75, unit: 'cup', name: 'plain yogurt' }, { amount: 0.5, unit: 'whole', name: 'lemon, juiced' }, { amount: 0.5, unit: 'cup', name: 'cold water' }], steps: ['Use cooked, cooled beet for the smoothest blend.', 'Blend with strawberries, yogurt, lemon, and water.', 'Taste, adjust the lemon, and pour immediately.'] },
  { id: 'citrus-press', title: 'Citrus on the counter', deck: 'Orange, carrot & fresh ginger', type: 'Juice', category: 'Bright', time: 10, image: 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=1000&q=85', imageAlt: 'Fresh orange juice poured into a glass', servings: 2, ingredients: [{ amount: 3, unit: 'whole', name: 'oranges, peeled' }, { amount: 2, unit: 'whole', name: 'carrots, scrubbed' }, { amount: 1, unit: 'piece', name: 'fresh ginger, about 2 cm' }, { amount: 0.5, unit: 'whole', name: 'lemon, peeled' }], steps: ['Wash the produce and peel the citrus.', 'Feed orange, carrot, ginger, and lemon through a juicer.', 'Stir, taste, and serve over ice if you like.'] },
  { id: 'green-press', title: 'The green press', deck: 'Cucumber, apple, celery & lime', type: 'Juice', category: 'Green', time: 8, image: 'https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A fresh green juice served chilled', servings: 2, ingredients: [{ amount: 1, unit: 'whole', name: 'cucumber' }, { amount: 2, unit: 'whole', name: 'green apples, cored' }, { amount: 2, unit: 'stalks', name: 'celery' }, { amount: 0.5, unit: 'whole', name: 'lime, peeled' }], steps: ['Rinse the cucumber, apples, and celery well.', 'Juice all the produce, alternating softer and firmer pieces.', 'Stir the juice and serve fresh over ice.'] },
  { id: 'ruby-press', title: 'Ruby root juice', deck: 'Beet, apple & lemon', type: 'Juice', category: 'Slow start', time: 10, image: 'https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A vivid fruit and vegetable drink', servings: 2, ingredients: [{ amount: 1, unit: 'small', name: 'raw beet, scrubbed and trimmed' }, { amount: 2, unit: 'whole', name: 'apples, cored' }, { amount: 0.5, unit: 'whole', name: 'lemon, peeled' }, { amount: 0.5, unit: 'inch', name: 'fresh ginger' }], steps: ['Scrub the beet carefully and cut produce to fit your juicer.', 'Juice beet, apples, lemon, and ginger.', 'Stir and serve. If using a blender, blend with a little water and strain through a fine sieve.'] },
  { id: 'mint-tea', title: 'Mint, steeped slowly', deck: 'Fresh mint, lemon & a little honey', type: 'Tea', category: 'Bright', time: 7, image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A cup of freshly brewed tea', servings: 2, ingredients: [{ amount: 2, unit: 'cups', name: 'just-boiled water' }, { amount: 2, unit: 'tablespoons', name: 'fresh mint leaves' }, { amount: 2, unit: 'slices', name: 'lemon' }, { amount: 1, unit: 'teaspoon', name: 'honey, optional' }], steps: ['Add mint to a warmed teapot or heat-safe jug.', 'Pour over just-boiled water and steep for 5 minutes.', 'Strain into cups, add lemon, and sweeten to taste.'] },
  { id: 'ginger-infusion', title: 'Ginger after rain', deck: 'Ginger, lemon & warm water', type: 'Tea', category: 'Slow start', time: 12, image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=1000&q=85', imageAlt: 'Warm tea in a ceramic cup', servings: 2, ingredients: [{ amount: 2, unit: 'cups', name: 'water' }, { amount: 1, unit: 'inch', name: 'fresh ginger, thinly sliced' }, { amount: 2, unit: 'slices', name: 'lemon' }, { amount: 1, unit: 'teaspoon', name: 'maple syrup, optional' }], steps: ['Add ginger and water to a small saucepan.', 'Bring to a gentle simmer, then cook for 8 minutes.', 'Strain into mugs and add lemon and maple syrup if desired.'] },
  { id: 'hibiscus-iced', title: 'Hibiscus in the afternoon', deck: 'Hibiscus, lime & plenty of ice', type: 'Tea', category: 'Iced', time: 15, image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A ruby-colored iced tea with citrus', servings: 2, ingredients: [{ amount: 2, unit: 'cups', name: 'boiling water' }, { amount: 2, unit: 'tablespoons', name: 'dried hibiscus petals' }, { amount: 1, unit: 'tablespoon', name: 'honey or sugar, optional' }, { amount: 1, unit: 'whole', name: 'lime, juiced' }, { amount: 1, unit: 'cup', name: 'ice' }], steps: ['Pour boiling water over hibiscus petals and steep for 8 minutes.', 'Strain, sweeten while warm if using, then cool completely.', 'Stir in lime juice and pour over ice.'] },
  { id: 'avocado-lime', title: 'Soft green morning', deck: 'Avocado, spinach & lime', category: 'Green', time: 6, image: 'https://images.unsplash.com/photo-1536935338788846bb9981813?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A creamy green drink with lime', servings: 2, ingredients: [{ amount: 0.5, unit: 'whole', name: 'ripe avocado' }, { amount: 1, unit: 'cup', name: 'baby spinach' }, { amount: 1, unit: 'whole', name: 'banana' }, { amount: 1, unit: 'cup', name: 'unsweetened soy milk' }, { amount: 0.5, unit: 'whole', name: 'lime, juiced' }], steps: ['Scoop the avocado into a blender and add spinach, banana, soy milk, and lime.', 'Blend until smooth, adding a little water if needed.', 'Taste and serve cold.'] },
  { id: 'mango-oat', title: 'Mango, slow and golden', deck: 'Mango, oats & cardamom', category: 'Slow start', time: 7, image: 'https://images.unsplash.com/photo-1525385133512-2f3bdd039054?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A golden mango drink in a glass', servings: 2, ingredients: [{ amount: 1, unit: 'cup', name: 'frozen mango' }, { amount: 0.5, unit: 'cup', name: 'rolled oats' }, { amount: 1, unit: 'cup', name: 'plain yogurt' }, { amount: 0.5, unit: 'cup', name: 'water or milk' }, { amount: 0.25, unit: 'teaspoon', name: 'ground cardamom' }], steps: ['Soak oats in the water or milk for 5 minutes.', 'Add mango, yogurt, and cardamom.', 'Blend until creamy and adjust thickness to taste.'] },
  { id: 'strawberry-basil', title: 'Strawberry garden', deck: 'Strawberry, basil & yogurt', category: 'Bright', time: 5, image: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=1000&q=85', imageAlt: 'Fresh berries ready for a smoothie', servings: 2, ingredients: [{ amount: 1, unit: 'cup', name: 'strawberries, fresh or frozen' }, { amount: 0.75, unit: 'cup', name: 'plain yogurt' }, { amount: 0.5, unit: 'cup', name: 'water' }, { amount: 4, unit: 'leaves', name: 'fresh basil' }, { amount: 1, unit: 'teaspoon', name: 'honey, optional' }], steps: ['Add strawberries, yogurt, water, and basil to the blender.', 'Blend until smooth.', 'Taste before adding optional honey and serve.'] },
  { id: 'cherry-cocoa', title: 'Cherry after hours', deck: 'Cherry, cocoa & oat milk', category: 'Slow start', time: 6, image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A dark berry smoothie in a glass', servings: 2, ingredients: [{ amount: 1, unit: 'cup', name: 'pitted cherries, frozen' }, { amount: 1, unit: 'tablespoon', name: 'unsweetened cocoa' }, { amount: 1, unit: 'cup', name: 'oat milk' }, { amount: 0.5, unit: 'whole', name: 'banana' }, { amount: 1, unit: 'teaspoon', name: 'sunflower-seed butter' }], steps: ['Check that cherries are pitted.', 'Blend cherries, cocoa, oat milk, banana, and seed butter until smooth.', 'Add more oat milk to thin, then serve.'] },
  { id: 'pineapple-press', title: 'Pineapple on ice', deck: 'Pineapple, cucumber & lime', type: 'Juice', category: 'Bright', time: 8, image: 'https://images.unsplash.com/photo-1536935338788846bb9981813?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A chilled tropical juice with lime', servings: 2, ingredients: [{ amount: 2, unit: 'cups', name: 'pineapple chunks' }, { amount: 0.5, unit: 'whole', name: 'cucumber' }, { amount: 0.5, unit: 'whole', name: 'lime, peeled' }, { amount: 0.5, unit: 'cup', name: 'cold water, optional' }], steps: ['Feed pineapple, cucumber, and lime through a juicer.', 'Stir in cold water if the flavor is very concentrated.', 'Pour over ice and drink fresh.'] },
  { id: 'watermelon-press', title: 'Red summer glass', deck: 'Watermelon, mint & lime', type: 'Juice', category: 'Iced', time: 7, image: 'https://images.unsplash.com/photo-1525385133512-2f3bdd039054?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A bright chilled fruit drink', servings: 2, ingredients: [{ amount: 3, unit: 'cups', name: 'seedless watermelon cubes' }, { amount: 5, unit: 'leaves', name: 'fresh mint' }, { amount: 0.5, unit: 'whole', name: 'lime, juiced' }, { amount: 1, unit: 'cup', name: 'ice' }], steps: ['Blend watermelon and mint until fluid.', 'Strain if you prefer a clear juice, or leave the pulp in.', 'Stir through lime juice and serve over ice.'] },
  { id: 'rooibos-orange', title: 'Rooibos by the window', deck: 'Rooibos, orange peel & cinnamon', type: 'Tea', category: 'Slow start', time: 10, image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A warm cup of herbal tea', servings: 2, ingredients: [{ amount: 2, unit: 'cups', name: 'just-boiled water' }, { amount: 2, unit: 'teaspoons', name: 'rooibos tea' }, { amount: 2, unit: 'strips', name: 'orange peel' }, { amount: 1, unit: 'small', name: 'cinnamon stick' }], steps: ['Add rooibos, orange peel, and cinnamon to a teapot.', 'Pour over just-boiled water and steep for 6 to 8 minutes.', 'Strain into cups and serve warm.'] },
  { id: 'apple-cinnamon-tea', title: 'Apple peel simmer', deck: 'Apple, cinnamon & black tea', type: 'Tea', category: 'Comfort', time: 12, image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=1000&q=85', imageAlt: 'A cup of tea served with a warm drink', servings: 2, ingredients: [{ amount: 2, unit: 'cups', name: 'water' }, { amount: 1, unit: 'whole', name: 'apple peel and core' }, { amount: 1, unit: 'small', name: 'cinnamon stick' }, { amount: 1, unit: 'teaspoon', name: 'black tea leaves' }], steps: ['Simmer apple peel and cinnamon in water for 8 minutes.', 'Turn off the heat, add black tea, and steep for 3 minutes.', 'Strain into mugs. This tea contains caffeine.'] },
];

const categories = ['Everything', 'Smoothies', 'Juices', 'Tea'];
const goals = ['All goals', 'Blood pressure support', 'Fat loss support', 'Gut health', 'Muscle building', 'Energy', 'Skin', 'Calm mind'] as const;
const RECIPE_PAGE_SIZE = 12;

const editorial: Record<string, RecipeEditorial> = {
  sunrise: { goal: 'Energy', calories: '~190-240', frequency: 'Enjoy as part of a varied breakfast routine.', story: 'This is a soft, bright start for mornings when something cool and easy sounds good. Peach brings the mellow sweetness; ginger keeps each sip lively.', ingredientNotes: ['Peaches bring fruit flavor and a naturally soft texture.', 'Orange and ginger add bright citrus and a little warmth.', 'Yogurt makes the blend creamy; choose plain to control added sugar.'], bodyConnection: 'Fruit, yogurt, and a meal that suits your day can be part of a steady morning routine. This drink is not a treatment for fatigue or any health condition.', qualityNotes: 'Frozen peaches are a practical year-round choice. Rinse fresh produce and choose plain yogurt with a short ingredient list if available.', caution: 'Contains dairy unless you choose a suitable alternative. Check labels for allergies and added sugars.', swaps: ['Use unsweetened soy yogurt for a dairy-free option.', 'Use fresh ripe peaches when in season.', 'Add oats if you want a more filling breakfast.'] },
  green: { goal: 'Fat loss support', calories: '~150-210', frequency: 'Occasionally as a snack or alongside a meal; not a meal replacement by default.', story: 'Pear, spinach, and lime make a fresh, green blend that tastes crisp rather than grassy. I keep the whole fruit in so the texture stays substantial.', ingredientNotes: ['Spinach adds a mild leafy flavor and blends easily.', 'Pear and banana give body and natural sweetness.', 'Oat milk loosens the texture; lime brings a sharper finish.'], bodyConnection: 'No single drink causes fat loss. This recipe can fit into an overall eating pattern that works for you; blending keeps more of the fruit’s fiber than juicing.', qualityNotes: 'Fresh or frozen spinach both work. Wash fresh greens well and use ripe fruit to avoid needing extra sweetener.', caution: 'Contains oat milk; check for gluten cross-contact if that matters to you. Anyone managing a medical diet should follow their clinician’s advice.', swaps: ['Use water instead of oat milk for a lighter texture.', 'Swap banana for extra pear.', 'Add plain yogurt for more protein.'] },
  berry: { goal: 'Muscle building', calories: '~260-330', frequency: 'A convenient snack; pair with a protein source if using it around training.', story: 'This one is closer to breakfast than a light juice. Oats make it thick, blueberries keep it fruity, and vanilla gives it that just-baked feeling.', ingredientNotes: ['Oats add texture and make the smoothie more filling.', 'Blueberries bring tart fruit flavor.', 'Milk and optional yogurt can contribute protein; amounts vary by product.'], bodyConnection: 'Training progress depends on an overall pattern of food, movement, and recovery. This smoothie is a convenient snack, not a muscle-building promise.', qualityNotes: 'Frozen berries are easy to store and blend well. Check milk and maple syrup labels; sweetness varies by brand.', caution: 'Contains oats and may contain dairy depending on your milk choice. Review allergens and adjust for your needs.', swaps: ['Use soy milk for a higher-protein plant option.', 'Skip maple syrup if your berries are sweet.', 'Add a spoon of nut butter for extra richness.'] },
  tropical: { goal: 'Skin', calories: '~210-280', frequency: 'Enjoy occasionally as a snack or breakfast drink.', story: 'Pineapple and mint make this feel like a small change of scenery. Coconut milk and yogurt keep it creamy rather than sharp.', ingredientNotes: ['Pineapple gives the blend a bright, tangy base.', 'Mint and lime lift the flavor without needing extra sugar.', 'Coconut milk changes the richness depending on the type used.'], bodyConnection: 'Skin health has many influences. A varied diet and hydration support general wellbeing, but this recipe is not a skin treatment or a promise of a particular result.', qualityNotes: 'Use frozen pineapple for a cold, thick texture. Compare coconut milk cartons with canned versions; they differ in fat and calories.', caution: 'Contains coconut and dairy unless substitutions are made. Check ingredient labels for allergens.', swaps: ['Use plain yogurt and water instead of coconut milk.', 'Use basil in place of mint.', 'Add frozen mango for a sweeter blend.'] },
  cocoa: { goal: 'Muscle building', calories: '~280-360', frequency: 'A snack option; pair with other foods to meet your individual needs.', story: 'Banana, cocoa, and almond butter make a thick, dessert-like glass that still feels easy to put together. Cinnamon adds warmth without asking for much else.', ingredientNotes: ['Banana thickens the smoothie and adds natural sweetness.', 'Cocoa brings a deep chocolate note.', 'Almond butter adds richness; the amount affects calories substantially.'], bodyConnection: 'This is simply a filling snack. It does not build muscle by itself; training, total protein intake, and recovery matter across the day.', qualityNotes: 'Choose unsweetened cocoa and check nut-butter labels for added sugar or salt. A very ripe banana often needs no extra sweetener.', caution: 'Contains almonds. Use a safe alternative if you have a nut allergy and check cross-contact information.', swaps: ['Use sunflower-seed butter if appropriate for your allergies.', 'Use soy milk for more protein than many nut milks.', 'Reduce almond butter for a lighter drink.'] },
  beet: { goal: 'Blood pressure support', calories: '~180-240', frequency: 'Rotate with other drinks; avoid treating it as a blood-pressure intervention.', story: 'Ruby hour is earthy, tart, and a little sweet. I like the contrast of beet and berries, with lemon to keep the finish bright.', ingredientNotes: ['Cooked beet gives color and an earthy base.', 'Strawberries bring acidity and sweetness.', 'Yogurt softens the flavor and gives the drink body.'], bodyConnection: 'Beetroot contains naturally occurring dietary nitrates, but one smoothie cannot predict or treat blood pressure. Keep prescribed care and clinician guidance central.', qualityNotes: 'Use cooked, cooled beet to blend smoothly. Frozen strawberries work well; rinse fresh berries before use.', caution: 'Beetroot can change urine or stool color. If you have a medical condition or take medication, ask your clinician about dietary changes.', swaps: ['Use orange instead of lemon for a softer flavor.', 'Use plant yogurt if avoiding dairy.', 'Add a little water for a thinner consistency.'] },
  'citrus-press': { goal: 'Energy', calories: '~130-190', frequency: 'Enjoy occasionally; whole fruit and water are good everyday options too.', story: 'This is a sharp, sunny juice for when you want citrus first. Ginger gives the carrot and orange a little edge.', ingredientNotes: ['Orange and lemon create the citrus base.', 'Carrot rounds out the sharpness.', 'Ginger adds a warming aroma.'], bodyConnection: 'Juice can be enjoyable, but it contains less fiber than whole fruit and can be easy to drink quickly. Consider portion size as part of your overall routine.', qualityNotes: 'Wash carrots thoroughly and peel citrus to reduce bitterness. A juicer’s yield and the produce size change the final amount.', caution: 'Citrus may not suit everyone, including some people with reflux or medication-related restrictions. This recipe is not a source of medical treatment.', swaps: ['Use one orange and add water for a lighter glass.', 'Add a small piece of fresh turmeric if you enjoy its flavor.', 'Blend with water and strain only if you prefer a smoother juice.'] },
  'green-press': { goal: 'Gut health', calories: '~90-150', frequency: 'Rotate with whole vegetables and meals; juice is not a digestive cleanse.', story: 'Cucumber, apple, and celery make a crisp, almost garden-like juice. Lime keeps the apple sweetness from taking over.', ingredientNotes: ['Cucumber contributes a mild, fresh flavor.', 'Apple adds sweetness; tart varieties keep it balanced.', 'Celery and lime make the finish savory and sharp.'], bodyConnection: 'Juicing removes much of the fiber found in whole produce. For everyday digestion, fiber-containing foods and fluids across the day matter more than a single juice.', qualityNotes: 'Wash produce carefully, especially celery. Use whole produce when juicing so you can control freshness and avoid added sugar.', caution: 'Celery is a common allergen. Check with a clinician if you have an allergy or are managing a medical diet.', swaps: ['Use half an apple for less sweetness.', 'Add a handful of spinach to a blender version.', 'Blend with water and keep the pulp for more fiber.'] },
  'ruby-press': { goal: 'Blood pressure support', calories: '~120-180', frequency: 'Occasionally and in a modest portion; not as a substitute for clinical care.', story: 'Ruby root juice is bright and earthy, with apple bringing a little sweetness to beet and lemon. Ginger makes the aroma feel warmer.', ingredientNotes: ['Beet has an earthy flavor and naturally occurring nitrates.', 'Apple softens the beet and lemon.', 'Ginger adds a peppery note.'], bodyConnection: 'Dietary nitrates in beetroot are being studied, but this drink does not diagnose, lower, or treat blood pressure. Discuss dietary changes with your healthcare professional.', qualityNotes: 'Scrub beets thoroughly and trim the ends. Juicer yield varies; blending with water and straining is an alternative, though it still removes fiber.', caution: 'Beetroot may change urine or stool color. Ask a clinician before making dietary changes if you take blood-pressure medication or have relevant health concerns.', swaps: ['Use orange instead of apple.', 'Blend with water and keep the pulp if you prefer more fiber.', 'Use less ginger for a milder finish.'] },
  'mint-tea': { goal: 'Calm mind', calories: '~0-25', frequency: 'Enjoy as an occasional or regular unsweetened drink if it suits you.', story: 'Fresh mint steeped slowly is a gentle pause in the day. Lemon makes it bright, while honey stays optional.', ingredientNotes: ['Mint gives the infusion its fresh aroma.', 'Lemon adds fragrance and acidity.', 'Honey is optional and adds sugar.'], bodyConnection: 'A warm drink can be part of a calming routine, though it is not a treatment for stress or anxiety. Choose caffeine-free ingredients if you want to avoid caffeine.', qualityNotes: 'Rinse mint and steep covered to hold its aroma. Dried mint can be used; start with less and adjust to taste.', caution: 'Honey is not suitable for infants under 12 months. Mint may not suit everyone with reflux; omit it if it bothers you.', swaps: ['Use orange peel instead of lemon.', 'Chill the tea and pour over ice.', 'Skip honey or use a sweetener that suits your needs.'] },
  'ginger-infusion': { goal: 'Gut health', calories: '~0-25', frequency: 'Sip occasionally as a warm drink; it is not a digestive remedy.', story: 'Ginger simmers gently with water, making a simple, warming cup. Lemon and a little maple syrup are there if you want them.', ingredientNotes: ['Ginger brings a peppery, aromatic flavor.', 'Lemon brightens the infusion.', 'Maple syrup is optional and adds sweetness.'], bodyConnection: 'Warm drinks can feel comforting, but this infusion does not treat digestive symptoms. Persistent or severe symptoms deserve professional advice.', qualityNotes: 'Fresh ginger can be scrubbed and thinly sliced; peeling is optional when it is clean. Simmer gently to avoid an overly sharp taste.', caution: 'Ginger can interact with some medicines or affect some conditions. Ask a clinician if you are unsure, especially with regular use.', swaps: ['Use orange peel instead of lemon.', 'Add cinnamon while simmering.', 'Serve chilled after cooling.'] },
  'hibiscus-iced': { goal: 'Calm mind', calories: '~0-35', frequency: 'Enjoy as an occasional chilled, caffeine-free option; sweeten lightly if desired.', story: 'Hibiscus turns the water ruby red while it steeps. Lime and ice make this a bright afternoon drink that can be prepared ahead.', ingredientNotes: ['Hibiscus petals give color and a tart flavor.', 'Lime sharpens the finish.', 'Sweetener is optional; the amount changes the calories.'], bodyConnection: 'This is a flavorful, caffeine-free infusion. Hibiscus may affect blood pressure or interact with medication, so it should not be used as treatment.', qualityNotes: 'Buy food-grade dried hibiscus from a reliable source and strain well. Refrigerate promptly and use within a few days.', caution: 'If you are pregnant, nursing, taking medication, or managing blood pressure, ask a healthcare professional before drinking hibiscus regularly.', swaps: ['Use orange instead of lime.', 'Add sparkling water just before serving.', 'Leave out sweetener for a sharper drink.'] },
  'avocado-lime': { goal: 'Skin', calories: '~230-310', frequency: 'Enjoy as an occasional breakfast or snack in a varied routine.', story: 'Avocado gives this green smoothie a soft, rich texture. Lime and banana balance it, while spinach stays in the background.', ingredientNotes: ['Avocado contributes creaminess and unsaturated fats.', 'Spinach adds a mild leafy flavor.', 'Soy milk adds body; nutrition varies by brand.'], bodyConnection: 'Skin health is influenced by many factors. This smoothie is food, not a skin treatment or a promise of a particular result.', qualityNotes: 'Use a ripe avocado and fresh lime. Unsweetened soy milk helps keep added sugar lower.', caution: 'Contains soy. Check labels and choose an alternative that is appropriate for your allergies.', swaps: ['Use oat milk if avoiding soy.', 'Use half an avocado for a lighter texture.', 'Add cucumber for a fresher finish.'] },
  'mango-oat': { goal: 'Energy', calories: '~220-300', frequency: 'Enjoy as a breakfast drink or snack as it fits your day.', story: 'Mango and cardamom make a gently fragrant blend, with oats giving it a spoonable, breakfast-like body.', ingredientNotes: ['Mango gives sweetness and a bright fruit base.', 'Oats add texture and fiber.', 'Yogurt adds creaminess; choose plain to control sweetness.'], bodyConnection: 'A meal or snack that combines fruit and other satisfying ingredients can fit a steady routine. It is not a treatment for low energy.', qualityNotes: 'Frozen mango works well and reduces prep. Soak oats briefly for a smoother blend.', caution: 'Contains oats and dairy unless substitutions are made. Check labels for allergies and cross-contact.', swaps: ['Use soy yogurt for a plant-based option.', 'Add a pinch of cinnamon instead of cardamom.', 'Use water and skip yogurt for a lighter drink.'] },
  'strawberry-basil': { goal: 'Calm mind', calories: '~120-190', frequency: 'Enjoy when you want a small, refreshing snack.', story: 'A few basil leaves make strawberry yogurt taste unexpectedly garden-fresh. It is quick enough for a warm afternoon pause.', ingredientNotes: ['Strawberries bring a sweet-tart fruit flavor.', 'Basil adds aroma; a few leaves are enough.', 'Honey is optional and can be skipped when berries are ripe.'], bodyConnection: 'A pleasant snack can be part of a mindful pause, but food is not a treatment for stress or anxiety.', qualityNotes: 'Use ripe strawberries for the best flavor. Frozen berries make a colder, thicker drink.', caution: 'Contains dairy unless using a suitable alternative. Check labels for allergies.', swaps: ['Use mint instead of basil.', 'Use unsweetened plant yogurt.', 'Add water gradually to reach your preferred texture.'] },
  'cherry-cocoa': { goal: 'Muscle building', calories: '~200-280', frequency: 'Use as a snack; pair with other foods to meet individual needs.', story: 'Cherry and cocoa make a dark, fruity smoothie that feels like dessert without needing much added sweetness.', ingredientNotes: ['Pitted cherries bring tart fruit flavor.', 'Cocoa adds depth.', 'Seed butter makes the drink richer; check its protein content on the label.'], bodyConnection: 'Muscle building depends on training, total nutrition, and recovery over time. One smoothie cannot produce that outcome by itself.', qualityNotes: 'Use frozen pitted cherries and verify pits are removed. Choose unsweetened cocoa and seed butter.', caution: 'Contains sunflower seed butter. Review allergen and cross-contact labels.', swaps: ['Use banana instead of seed butter for a softer taste.', 'Use soy milk for more protein than many plant milks.', 'Add ice for a thicker texture.'] },
  'pineapple-press': { goal: 'Gut health', calories: '~80-140', frequency: 'Enjoy occasionally; include whole produce for fiber in your overall routine.', story: 'Pineapple and lime are bright and sharp, while cucumber cools the finish. This one tastes best freshly pressed over ice.', ingredientNotes: ['Pineapple makes the main sweet-tart flavor.', 'Cucumber softens and freshens the juice.', 'Lime adds acidity without extra sweetener.'], bodyConnection: 'Juicing removes much of the fiber from whole produce. Include fiber-containing foods through the day; this juice is not a cleanse or digestive treatment.', qualityNotes: 'Wash the cucumber and cut produce to suit your juicer. Yield depends on ripeness and equipment.', caution: 'Pineapple and citrus can bother some people with reflux or sensitivities. Adjust to what suits you.', swaps: ['Blend with water and keep the pulp.', 'Use lemon instead of lime.', 'Add mint for a cooler aroma.'] },
  'watermelon-press': { goal: 'Calm mind', calories: '~60-110', frequency: 'A refreshing occasional drink, especially in warm weather.', story: 'Watermelon, mint, and lime are simple and cooling. Blend it when the fruit is ripe and cold, then decide whether you want to strain it.', ingredientNotes: ['Watermelon supplies most of the liquid and sweetness.', 'Mint adds a fresh aroma.', 'Lime gives the drink a tart edge.'], bodyConnection: 'This is a refreshing drink, not a detox or a treatment. Keeping the pulp retains more of the fruit’s fiber.', qualityNotes: 'Use ripe seedless watermelon and chill it first. Refrigerate leftovers promptly.', caution: 'Contains no caffeine. If you have a specific dietary plan, count the fruit portion as appropriate for you.', swaps: ['Use basil instead of mint.', 'Add sparkling water at serving.', 'Skip straining to keep more pulp.'] },
  'rooibos-orange': { goal: 'Calm mind', calories: '~0-15', frequency: 'Enjoy regularly if it suits you; rooibos is naturally caffeine-free.', story: 'Rooibos, orange peel, and cinnamon steep into a rounded cup that works well for a quiet evening.', ingredientNotes: ['Rooibos has a naturally mellow, earthy flavor.', 'Orange peel adds citrus aroma.', 'Cinnamon brings warmth without sweetener.'], bodyConnection: 'A warm caffeine-free drink can support a calming evening routine, but it does not treat sleep or anxiety concerns.', qualityNotes: 'Use food-grade orange peel and rinse the orange first. Cover the pot while steeping to retain aroma.', caution: 'If you have allergies or take medication, check whether these ingredients fit your needs.', swaps: ['Use lemon peel instead of orange.', 'Serve over ice after chilling.', 'Add a small amount of honey if desired.'] },
  'apple-cinnamon-tea': { goal: 'Calm mind', calories: '~5-25', frequency: 'Enjoy occasionally; black tea contains caffeine.', story: 'Apple peel simmers with cinnamon, then black tea joins at the end so the cup stays fragrant rather than bitter.', ingredientNotes: ['Apple peel adds a light fruit aroma.', 'Cinnamon brings warmth.', 'Black tea contributes caffeine and a brisk finish.'], bodyConnection: 'A warm drink can be part of a daily ritual. Caffeine affects people differently and this tea is not a sleep aid.', qualityNotes: 'Wash the apple well before peeling. Use food-grade cinnamon and avoid over-steeping the black tea.', caution: 'Contains caffeine. Consider timing and personal sensitivity; check ingredients for allergies.', swaps: ['Use rooibos instead of black tea for caffeine-free.', 'Add orange peel with the apple.', 'Skip sweetener to keep the flavor simple.'] },
};

function recipeType(recipe: Recipe): DrinkType {
  return recipe.type || 'Smoothie';
}

function initialSaved() {
  try { return JSON.parse(localStorage.getItem('sjt-saved') || localStorage.getItem('blender-notes-saved') || '[]') as string[]; }
  catch { return []; }
}

function amountText(amount: number) {
  const rounded = Math.round(amount * 4) / 4;
  const whole = Math.floor(rounded);
  const fraction = rounded - whole;
  const fractionText = fraction === 0.25 ? '¼' : fraction === 0.5 ? '½' : fraction === 0.75 ? '¾' : '';
  if (fractionText) return whole ? `${whole}${fractionText}` : fractionText;
  return String(rounded);
}

function App() {
  const pathname = window.location.pathname;
  const isNearbyPage = pathname === '/nearby';
  const isShopPage = pathname === '/shop';
  const isBlogPage = !isNearbyPage && !isShopPage;
  const commercePreview = import.meta.env.VITE_SJT_COMMERCE_PREVIEW === 'true';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Everything');
  const [goal, setGoal] = useState<(typeof goals)[number]>('All goals');
  const [recipePage, setRecipePage] = useState(1);
  const [saved, setSaved] = useState<string[]>(initialSaved);
  const [showSaved, setShowSaved] = useState(false);
  const [selected, setSelected] = useState<Recipe | null>(null);
  const [servings, setServings] = useState(2);
  const [shoppingItems, setShoppingItems] = useState<string[]>([]);
  const [shoppingOpen, setShoppingOpen] = useState(false);
  const [guideMessage, setGuideMessage] = useState('');
  const guidePaymentUrl = import.meta.env.VITE_SJT_GUIDE_CHECKOUT_URL as string | undefined;

  const visibleRecipes = useMemo(() => recipes.filter((recipe) => {
    const matchesText = `${recipe.title} ${recipe.deck} ${recipeType(recipe)} ${recipe.category}`.toLowerCase().includes(query.toLowerCase());
    const matchesType = category === 'Everything' || (category === 'Smoothies' && recipeType(recipe) === 'Smoothie') || (category === 'Juices' && recipeType(recipe) === 'Juice') || (category === 'Tea' && recipeType(recipe) === 'Tea');
    const matchesGoal = goal === 'All goals' || editorial[recipe.id].goal === goal;
    return matchesText && (showSaved ? saved.includes(recipe.id) : matchesType && matchesGoal);
  }), [category, goal, query, saved, showSaved]);
  const recipePageCount = Math.max(1, Math.ceil(visibleRecipes.length / RECIPE_PAGE_SIZE));
  const currentRecipes = visibleRecipes.slice((recipePage - 1) * RECIPE_PAGE_SIZE, recipePage * RECIPE_PAGE_SIZE);

  function toggleSaved(id: string) {
    setSaved((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      localStorage.setItem('sjt-saved', JSON.stringify(next));
      return next;
    });
  }

  function openRecipe(recipe: Recipe) {
    setSelected(recipe);
    setServings(recipe.servings);
  }

  function addToList(recipe: Recipe) {
    const next = recipe.ingredients.map((item) => `${amountText(item.amount * servings / recipe.servings)} ${item.unit} ${item.name}`);
    setShoppingItems((current) => Array.from(new Set([...current, ...next])));
    setShoppingOpen(true);
  }

  async function downloadGuidePreview() {
    setGuideMessage('Preparing your sample…');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
      const pageWidth = 210;
      const margin = 18;
      const textWidth = pageWidth - margin * 2;
      const clean = (value: string) => value.normalize('NFKD').replace(/[^\x20-\x7E]/g, '');
      let cursor = 22;
      const addText = (value: string, size = 10, bold = false, gap = 4) => {
        pdf.setFont('helvetica', bold ? 'bold' : 'normal');
        pdf.setFontSize(size);
        const lines = pdf.splitTextToSize(clean(value), textWidth);
        if (cursor + lines.length * size * 0.48 > 278) {
          pdf.addPage();
          cursor = 20;
        }
        pdf.text(lines, margin, cursor);
        cursor += lines.length * size * 0.48 + gap;
      };

      pdf.setTextColor(72, 91, 67);
      addText('SJT · SIP JOURNAL', 11, true, 12);
      addText('The 30-Day Sip Guide', 26, true, 5);
      addText('A story-first collection of smoothies, juices, and tea for everyday routines.', 12, false, 8);
      addText('SAMPLE EDITION · 3 OF 20 RECIPES', 9, true, 12);
      addText('A gentle note', 14, true, 3);
      addText('Wellness goals are editorial categories, not medical advice. No drink diagnoses, treats, or cures a condition. Calorie figures are rough estimates and should be verified before publication.', 9, false, 10);
      addText('A month of variety', 16, true, 4);
      for (let day = 1; day <= 30; day += 1) {
        const recipe = recipes[(day - 1) % recipes.length];
        addText(`Day ${String(day).padStart(2, '0')}  ·  ${recipe.title}  ·  ${recipeType(recipe)}`, 9, false, 2);
      }

      for (const recipe of recipes.slice(0, 3)) {
        pdf.addPage();
        cursor = 20;
        const notes = editorial[recipe.id];
        pdf.setTextColor(72, 91, 67);
        addText(`${recipeType(recipe).toUpperCase()} · ${notes.goal.toUpperCase()}`, 9, true, 3);
        addText(recipe.title, 22, true, 3);
        addText(recipe.deck, 11, false, 7);
        addText(`${recipe.time} minutes · Serves ${recipe.servings} · ${notes.calories} calories (estimate)`, 9, true, 3);
        addText(`Frequency: ${notes.frequency}`, 9, false, 6);
        addText('The story', 14, true, 2);
        addText(notes.story, 9, false, 5);
        addText('Why these ingredients', 14, true, 2);
        notes.ingredientNotes.forEach((note) => addText(`- ${note}`, 9, false, 2));
        addText('Ingredients', 14, true, 2);
        recipe.ingredients.forEach((ingredient) => addText(`- ${amountText(ingredient.amount)} ${ingredient.unit} ${ingredient.name}`, 9, false, 2));
        addText('Method', 14, true, 2);
        recipe.steps.forEach((step, index) => addText(`${index + 1}. ${step}`, 9, false, 2));
        addText('The body connection', 14, true, 2);
        addText(notes.bodyConnection, 9, false, 5);
        addText('Quality & gentle caution', 14, true, 2);
        addText(notes.qualityNotes, 9, false, 3);
        addText(notes.caution, 9, false, 2);
      }

      pdf.save('sjt-30-day-sip-guide-sample.pdf');
      setGuideMessage('Your sample guide is ready. It includes a 30-day rotation and three complete recipes.');
    } catch (error) {
      setGuideMessage(error instanceof Error ? error.message : 'The sample could not be created. Please try again.');
    }
  }

  return <main className="blender-app">
    <header className="site-header">
      <a className="wordmark" href="/blog" aria-label="SJT home"><span className="wordmark-icon">SJT</span><span>SJT<br /><i>sip journal</i></span></a>
      <nav className="desktop-nav" aria-label="Main navigation"><a href="/blog" aria-current={isBlogPage ? 'page' : undefined}>Blog</a><a href="/nearby" aria-current={isNearbyPage ? 'page' : undefined}>Nearby</a><a className={!commercePreview ? 'locked-nav' : ''} href="/shop" aria-current={isShopPage ? 'page' : undefined}>Shop <small>{commercePreview ? 'PREVIEW' : 'LOCKED'}</small></a></nav>
      {isBlogPage ? <button className={`saved-button ${showSaved ? 'selected' : ''}`} onClick={() => { setShowSaved(!showSaved); setCategory('Everything'); setGoal('All goals'); setRecipePage(1); }} aria-pressed={showSaved}>Saved <span>{saved.length.toString().padStart(2, '0')}</span></button> : <a className="saved-button back-to-blog" href="/blog">Back to blog</a>}
    </header>

    {isBlogPage && <>
    <section className="blender-hero" id="top">
      <div className="hero-copy"><p className="section-kicker">SJT · SMOOTHIES, JUICES & TEA</p><h1>A little good<br />in your <em>glass.</em></h1><p>Blended, pressed, or steeped slowly. Find something lovely to sip.</p><a href="#recipes" className="hero-link">Find your next sip <span>↘</span></a></div>
      <div className="hero-image" role="img" aria-label="Fresh fruit and a smoothie on a sunlit table"><span className="hero-image-note">FIELD NOTES · VOL. 01</span></div>
      <div className="hero-caption"><span>GOOD DRINKS, NO BIG SPEECH.</span><span>01 — 20</span></div>
    </section>

    <section className="recipe-section" id="recipes">
      <div className="section-heading"><div><p className="section-kicker">THE RECIPE INDEX</p><h2>{showSaved ? 'Your saved things.' : 'Find a good sip.'}</h2></div><label className="search-box"><span>⌕</span><input aria-label="Search recipes" placeholder="Search ingredients or mood" value={query} onChange={(event) => { setQuery(event.target.value); setRecipePage(1); }} /><kbd>↵</kbd></label></div>
      <div className="recipe-controls"><div className="category-tabs" role="group" aria-label="Filter by drink type">{categories.map((item) => <button key={item} className={!showSaved && category === item ? 'current' : ''} aria-pressed={!showSaved && category === item} onClick={() => { setCategory(item); setShowSaved(false); setRecipePage(1); }}>{item}</button>)}</div><span className="result-count">{visibleRecipes.length} RECIPES</span></div>
      <div className="goal-controls" role="group" aria-label="Filter by wellness goal"><span>EXPLORE BY</span>{goals.map((item) => <button key={item} className={goal === item ? 'current' : ''} aria-pressed={goal === item} onClick={() => { setGoal(item); setShowSaved(false); setRecipePage(1); }}>{item}</button>)}</div>
      {visibleRecipes.length ? <div className="recipe-grid">{currentRecipes.map((recipe, index) => <article className="recipe-card" key={recipe.id} style={{ animationDelay: `${index * 55}ms` }}>
        <button className="recipe-photo" onClick={() => openRecipe(recipe)} aria-label={`View ${recipe.title}`}><img src={recipe.image} alt={recipe.imageAlt} loading="lazy" /><span className="photo-index">{String((recipePage - 1) * RECIPE_PAGE_SIZE + index + 1).padStart(2, '0')}</span><span className="photo-arrow">↗</span></button>
        <div className="recipe-meta"><span>{recipeType(recipe).toUpperCase()} · {recipe.category.toUpperCase()}</span><span>{recipe.time} MIN</span></div>
        <div className="card-title-row"><button className="recipe-title" onClick={() => openRecipe(recipe)}>{recipe.title}</button><button className={`save-star ${saved.includes(recipe.id) ? 'is-saved' : ''}`} onClick={() => toggleSaved(recipe.id)} aria-label={saved.includes(recipe.id) ? 'Remove saved recipe' : 'Save recipe'} aria-pressed={saved.includes(recipe.id)}>{saved.includes(recipe.id) ? '★' : '☆'}</button></div>
        <p className="recipe-deck">{recipe.deck}</p>
      </article>)}</div> : <div className="empty-results"><span>Nothing in this collection yet.</span><button onClick={() => { setQuery(''); setShowSaved(false); setCategory('Everything'); setGoal('All goals'); setRecipePage(1); }}>Show all recipes</button></div>}
      {visibleRecipes.length > RECIPE_PAGE_SIZE && <nav className="recipe-pagination" aria-label="Recipe pages"><button disabled={recipePage === 1} onClick={() => { setRecipePage((current) => Math.max(1, current - 1)); document.getElementById('recipes')?.scrollIntoView({ behavior: 'smooth' }); }}>← Previous</button><span>PAGE {recipePage} OF {recipePageCount} · SHOWING {(recipePage - 1) * RECIPE_PAGE_SIZE + 1}–{Math.min(recipePage * RECIPE_PAGE_SIZE, visibleRecipes.length)} OF {visibleRecipes.length}</span><button disabled={recipePage === recipePageCount} onClick={() => { setRecipePage((current) => Math.min(recipePageCount, current + 1)); document.getElementById('recipes')?.scrollIntoView({ behavior: 'smooth' }); }}>Next →</button></nav>}
    </section>

    <section className="notebook-band" id="note"><div className="notebook-index">A NOTE FROM THE KITCHEN<br />NO. 001</div><p>It doesn’t need to be complicated<br />to be <em>worth making.</em></p><span>Keep the good bits. Leave the rest.</span></section>
    </>}
    {isNearbyPage && <div className="standalone-page"><Suspense fallback={<section className="nearby-loading">Loading nearby discovery…</section>}><NearbySpots /></Suspense></div>}
    {isShopPage && (commercePreview ? <ShopPreview onDownloadGuideSample={downloadGuidePreview} guideMessage={guideMessage} checkoutUrl={guidePaymentUrl} /> : <ShopLocked />)}
    <footer className="site-footer" id="about"><a className="wordmark" href="/blog" aria-label="SJT home"><span className="wordmark-icon">SJT</span><span>SJT<br /><i>sip journal</i></span></a><span>Smoothies, juices & tea, made with care.</span><span>© 2027 · SJT</span></footer>

    {isBlogPage && selected && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="recipe-modal" role="dialog" aria-modal="true" aria-labelledby="recipe-modal-title">
      <button className="modal-close" onClick={() => setSelected(null)} aria-label="Close recipe">×</button><img className="modal-image" src={selected.image} alt={selected.imageAlt} />
      <div className="modal-content"><p className="section-kicker">{recipeType(selected).toUpperCase()} · {selected.category.toUpperCase()} · {selected.time} MIN</p><h2 id="recipe-modal-title">{selected.title}</h2><p className="modal-deck">{selected.deck}</p>
        <section className="recipe-story"><div className="story-meta"><span>{editorial[selected.id].goal}</span><span>{selected.time} MIN · SERVES {selected.servings} · {editorial[selected.id].calories} CAL EST.</span><span>{editorial[selected.id].frequency}</span></div><h3>The story</h3><p>{editorial[selected.id].story}</p><h3>Why these ingredients</h3><ul>{editorial[selected.id].ingredientNotes.map((note) => <li key={note}>{note}</li>)}</ul><h3>The body connection</h3><p>{editorial[selected.id].bodyConnection}</p></section>
        <div className="serving-control"><span>MAKES</span><button onClick={() => setServings(Math.max(1, servings - 1))} aria-label="Decrease servings">−</button><strong>{servings}</strong><button onClick={() => setServings(servings + 1)} aria-label="Increase servings">+</button><span>{selected.type === 'Tea' ? 'CUPS' : 'GLASSES'}</span></div>
        <div className="ingredient-heading"><h3>What goes in</h3><button onClick={() => addToList(selected)}>Add to list +</button></div>
        <ul className="ingredient-list">{selected.ingredients.map((ingredient) => <li key={ingredient.name}><span>{ingredient.name}</span><span>{amountText(ingredient.amount * servings / selected.servings)} {ingredient.unit}</span></li>)}</ul>
        <h3 className="method-heading">The easy bit</h3><ol className="steps-list">{selected.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        <section className="recipe-notes"><h3>Make it yours</h3><ul>{editorial[selected.id].swaps.map((swap) => <li key={swap}>{swap}</li>)}</ul><h3>Quality notes</h3><p>{editorial[selected.id].qualityNotes}</p><h3>A gentle caution</h3><p>{editorial[selected.id].caution}</p><p className="nutrition-disclaimer">Calories are rough estimates, not lab analysis. Check ingredient labels and confirm nutrition values before publishing or relying on them for dietary needs.</p></section>
      </div>
    </section></div>}

    {isBlogPage && shoppingOpen && <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShoppingOpen(false); }}><aside className="shopping-drawer" role="dialog" aria-modal="true" aria-labelledby="shopping-heading"><button className="modal-close" onClick={() => setShoppingOpen(false)} aria-label="Close shopping list">×</button><p className="section-kicker">A LITTLE LIST</p><h2 id="shopping-heading">Market things.</h2><p className="drawer-copy">Ingredients gathered from your recipe notes.</p><ul>{shoppingItems.map((item) => <li key={item}><label><input type="checkbox" /><span>{item}</span></label></li>)}</ul><button className="clear-list" onClick={() => setShoppingItems([])}>Clear list</button></aside></div>}
  </main>;
}

export default App;