# Single-photo portion check

The browser measures the fraction of the frame occupied by coloured, textured
regions. This is a rough proxy for the projected area of food. The scale of
the image is unknown. A correction is only appropriate on a close overhead
view of one plain light plate. The model must identify that view and describe
the layer. Multiple images, notes, a known mass, other views or a failed
measurement skip the correction. No reference images accompany user photos.

## Calibration

Source data came from [Nutrition5k](https://github.com/google-research-datasets/Nutrition5k)
by Thames et al., CVPR 2021, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
using the [overhead RGB mirror](https://huggingface.co/datasets/ai5labsOfficial/nutrition5k).
The only derived data used at runtime are four rounded aggregate values.

1. Use rows in CSV order with mass strictly between 10 and 1800 g. Exclude
   timestamps within 86400 seconds of any of the twelve evaluation images
   (1566851549, 1564588483, 1558724932, 1559667948, 1564503219, 1562946006,
   1558549214, 1563389719, 1565021714, 1564171935, 1561739805, 1566417475).
2. Shuffle with Python's `random.Random(158)`. Keep the first 160 examples
   whose timestamps are more than 360 seconds from every previously selected one.
3. Average RGB within each 4 by 4 pixel block of the 640 by 480 image. Measure
   the area with the thresholds in `src/lib/plateArea.ts`, normalizing by
   the square of the shorter dimension. The browser approximates this with
   high quality canvas downsampling. 133 photos passed the signal checks.
4. Divide weighed grams by normalized area. The 25th, 50th, 75th and 90th
   percentiles were 456.37, 685.57, 933.02 and 1200.53. Assigning them to
   light, single, mounded and heaped servings is a heuristic. There are no
   layer annotations in these measurements.

The correction uses a weighted geometric mean with the ingredient estimate
and limits the multiplier to 0.45–1.8. Outliers beyond a factor of four
are discarded. Framing, lighting, background clutter, liquids and occlusion
can all affect this method. The twelve benchmark pictures were used during
development and share the camera setup. Assess generalization separately
with weighed portions on phones.
