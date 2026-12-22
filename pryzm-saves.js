/**
 * pryzm-saves.js — Simon's 9 saved Pryzm looks (pryzm.design > My work), converted to 256px states.
 * Mirror of assets/pryzm-saves/pryzm-saves.json. Each look carries its raw Pryzm settings (look.pryzm)
 * and the equivalent 256px WebGL2 state (look.state). Looks with a sourceImage load the bundled image
 * automatically (replace the PNG in assets/pryzm-saves/ with a higher-res original any time).
 */
window.PRYZM_SAVES_256PX = {
  "version": 1,
  "seedVersion": "pryzm-saves-2026-12-22.1",
  "source": "pryzm.design/my-work (account simon256px), captured 2026-12-22",
  "looks": [
    {
      "id": "pryzm-indigo-mist",
      "pryzmId": "2e945ae0-2c63-481a-91ef-df16f621c588",
      "title": "Indigo Mist",
      "savedDate": "2026-11-18",
      "savedLabel": "Nov 18",
      "sourceImage": "assets/pryzm-saves/indigo-mist-source.png",
      "aspectRatio": "4:3",
      "pryzmAspectLabel": "Landscape (4:3)",
      "tag": "Pryzm · Image",
      "swatches": [
        "#f7f7f2",
        "#e4e6c3",
        "#899878",
        "#222725",
        "#121113"
      ],
      "note": "Gradient layer is at 0% in Pryzm, so the bundled image drives the look.",
      "state": {
        "media": {
          "enabled": true,
          "fit": "cover",
          "scale": 1,
          "panX": 0,
          "panY": 0,
          "opacity": 1
        },
        "gradient": {
          "enabled": false,
          "mode": "linear",
          "stops": [
            "#f7f7f2",
            "#e4e6c3",
            "#899878",
            "#222725",
            "#121113"
          ],
          "angle": 190,
          "warp": 0,
          "flow": 0,
          "scale": 0.4,
          "detail": 0,
          "contrast": 0.5,
          "opacity": 0,
          "blend": "overlay",
          "color1": "#f7f7f2",
          "color2": "#e4e6c3",
          "color3": "#899878",
          "color4": "#121113"
        },
        "glass": {
          "enabled": true,
          "mode": "frosted",
          "refraction": 0.97,
          "blur": 2,
          "bump": 0
        },
        "dither": {
          "enabled": true,
          "algorithm": "levels",
          "matrix": "bayer8",
          "scale": 2,
          "levels": 4,
          "strength": 1,
          "quantize": "luma"
        },
        "halftone": {
          "enabled": true,
          "style": "dots",
          "cellSize": 4,
          "dotScale": 1,
          "staggerRows": false,
          "mode": "color",
          "paper": 0.03,
          "paperColor": "#ffffff",
          "emboss": 0,
          "mix": 0.3
        },
        "grain": {
          "enabled": true,
          "mode": "additive",
          "amount": 0.16,
          "size": 1
        },
        "pipelineOrder": [
          "adjust",
          "gradientMap",
          "optics",
          "waves",
          "glass",
          "pixelate",
          "plaid",
          "pixelSort",
          "edge",
          "dither",
          "halftone",
          "woodcut",
          "jpegGlitch",
          "ascii",
          "light",
          "flare",
          "crt",
          "vhs",
          "grain"
        ],
        "aspect": "4:3",
        "animate": true,
        "speed": 1
      },
      "pryzm": {
        "studioUrl": "https://pryzm.design/studio?look=2e945ae0-2c63-481a-91ef-df16f621c588",
        "animationSpeed": "1.0x",
        "gradientStops": [
          "#f7f7f2",
          "#e4e6c3",
          "#899878",
          "#222725",
          "#121113"
        ],
        "effects": {
          "Image": {
            "enabled": true,
            "blendMode": "Overlay",
            "blur": 0,
            "scale": 1,
            "positionX": 0,
            "positionY": 0,
            "brightness": 0,
            "contrast": 1,
            "saturation": 1,
            "exposure": 0,
            "filter": "None"
          },
          "Gradient": {
            "shape": "Linear",
            "opacity": "0%",
            "angle": 190,
            "warp": 0,
            "flow": 0,
            "scale": 0.4,
            "detail": 0,
            "contrast": 0.5
          },
          "Glass": {
            "mode": "Frosted Glass",
            "amount": 0.97,
            "scale": 16,
            "bumpiness": 0
          },
          "Dither": {
            "enabled": true,
            "algorithm": "Ordered",
            "matrixSize": "8x8",
            "patternScale": 2,
            "colorLevels": 4,
            "strength": 1,
            "quantize": "Luma"
          },
          "Halftone": {
            "enabled": true,
            "style": "Dots",
            "cellSize": "4px",
            "dotScale": 0.45,
            "staggerRows": false,
            "color": "Source",
            "paper": 0.03,
            "paperColor": "#ffffff",
            "emboss": 0
          },
          "Grain": {
            "enabled": true,
            "amount": 0.1,
            "size": 1,
            "blend": "Additive"
          }
        }
      }
    },
    {
      "id": "pryzm-clay-reeded",
      "pryzmId": "ea5b9610-6480-4467-9e78-42156835d906",
      "title": "Clay Reeded",
      "savedDate": "2026-08-14",
      "savedLabel": "Aug 14",
      "sourceImage": null,
      "aspectRatio": "4:3",
      "pryzmAspectLabel": "Landscape (4:3)",
      "tag": "Pryzm · Reeded",
      "swatches": [
        "#540b0e",
        "#9e2a2b",
        "#e09f3e",
        "#fff3b0",
        "#335c67"
      ],
      "note": "",
      "state": {
        "gradient": {
          "enabled": true,
          "mode": "radial",
          "stops": [
            "#540b0e",
            "#9e2a2b",
            "#e09f3e",
            "#fff3b0",
            "#335c67"
          ],
          "centerX": 0.6,
          "centerY": 0.2,
          "warp": 2,
          "flow": 0,
          "scale": 0.6,
          "detail": 2,
          "contrast": 1.5,
          "opacity": 1,
          "stretch": 1.8,
          "reach": 0.8,
          "bias": 0.3,
          "color1": "#540b0e",
          "color2": "#9e2a2b",
          "color3": "#e09f3e",
          "color4": "#335c67"
        },
        "optics": {
          "enabled": true,
          "chromatic": 0,
          "barrel": 0,
          "prism": 0,
          "softness": 0.05
        },
        "glass": {
          "enabled": true,
          "mode": "reeded",
          "ribs": 16,
          "refraction": 0.2,
          "highlight": 0.05,
          "shadow": 0.1
        },
        "grain": {
          "enabled": true,
          "mode": "additive",
          "amount": 0.16,
          "size": 1
        },
        "aspect": "4:3",
        "animate": true,
        "speed": 1
      },
      "pryzm": {
        "studioUrl": "https://pryzm.design/studio?look=ea5b9610-6480-4467-9e78-42156835d906",
        "animationSpeed": "1.0x",
        "gradientStops": [
          "#540b0e",
          "#9e2a2b",
          "#e09f3e",
          "#fff3b0",
          "#335c67"
        ],
        "effects": {
          "Gradient": {
            "shape": "Radial",
            "centerX": 0.6,
            "centerY": 0.2,
            "warp": 2,
            "flow": 0,
            "scale": 1,
            "detail": 2,
            "contrast": 1
          },
          "Optics": {
            "softness": 0.19,
            "aberration": 0
          },
          "Glass": {
            "mode": "Fluted Glass",
            "amount": 0.07,
            "strips": 16,
            "shadows": 0,
            "highlights": 0
          },
          "Grain": {
            "enabled": true,
            "amount": 0.1,
            "size": 1,
            "blend": "Additive"
          }
        }
      }
    },
    {
      "id": "pryzm-peony-mosaic",
      "pryzmId": "55551b88-ee71-498e-b3d7-1945e7230018",
      "title": "Peony Mosaic",
      "savedDate": "2026-08-14",
      "savedLabel": "Aug 14",
      "sourceImage": null,
      "aspectRatio": "4:3",
      "pryzmAspectLabel": "Landscape (4:3)",
      "tag": "Pryzm · Mosaic",
      "swatches": [
        "#ff595e",
        "#ffca3a",
        "#8ac926",
        "#1982c4",
        "#6a4c93"
      ],
      "note": "",
      "state": {
        "gradient": {
          "enabled": true,
          "mode": "warped",
          "stops": [
            "#ff595e",
            "#ffca3a",
            "#8ac926",
            "#1982c4",
            "#6a4c93"
          ],
          "warp": 1,
          "flow": 0,
          "scale": 2.3,
          "detail": 3,
          "contrast": 1.7,
          "opacity": 1,
          "color1": "#ff595e",
          "color2": "#ffca3a",
          "color3": "#8ac926",
          "color4": "#6a4c93"
        },
        "pixelate": {
          "enabled": true,
          "mode": "square",
          "size": 12,
          "rows": 16
        },
        "dither": {
          "enabled": true,
          "algorithm": "levels",
          "matrix": "blue",
          "scale": 2.5,
          "levels": 5,
          "strength": 1,
          "quantize": "rgb"
        },
        "grain": {
          "enabled": true,
          "mode": "additive",
          "amount": 0.16,
          "size": 1
        },
        "aspect": "4:3",
        "animate": true,
        "speed": 1
      },
      "pryzm": {
        "studioUrl": "https://pryzm.design/studio?look=55551b88-ee71-498e-b3d7-1945e7230018",
        "animationSpeed": "1.0x",
        "gradientStops": [
          "#ff595e",
          "#ffca3a",
          "#8ac926",
          "#1982c4",
          "#6a4c93"
        ],
        "effects": {
          "Gradient": {
            "shape": "Warped Field",
            "warp": 1,
            "flow": 0,
            "scale": 4,
            "detail": 3,
            "contrast": 2.42
          },
          "Pixelate": {
            "enabled": true,
            "size": 16
          },
          "Dither": {
            "enabled": true,
            "algorithm": "Blue noise",
            "patternScale": 3,
            "colorLevels": 5,
            "strength": 1,
            "quantize": "RGB"
          },
          "Grain": {
            "enabled": true,
            "amount": 0.1,
            "size": 1,
            "blend": "Additive"
          }
        }
      }
    },
    {
      "id": "pryzm-harbour-reeded",
      "pryzmId": "3bb80b51-1f4d-45fe-b2df-900bccb4caa5",
      "title": "Harbour Reeded",
      "savedDate": "2026-08-10",
      "savedLabel": "Aug 10",
      "sourceImage": "assets/pryzm-saves/harbour-reeded-source.png",
      "aspectRatio": "4:3",
      "pryzmAspectLabel": "Landscape (4:3)",
      "tag": "Pryzm · Image",
      "swatches": [
        "#1a1005",
        "#7a3d12",
        "#e08e2f",
        "#ffcf5c",
        "#fff4d6"
      ],
      "note": "",
      "state": {
        "media": {
          "enabled": true,
          "fit": "cover",
          "scale": 1.67,
          "panX": 0,
          "panY": 0,
          "opacity": 1
        },
        "gradient": {
          "enabled": true,
          "mode": "radial",
          "stops": [
            "#1a1005",
            "#1d1205",
            "#7a3d12",
            "#e08e2f",
            "#ffcf5c",
            "#fff4d6"
          ],
          "centerX": 0.5,
          "centerY": 0.5,
          "warp": 1.75,
          "flow": 0.42,
          "scale": 3.21,
          "detail": 3,
          "contrast": 0.5,
          "opacity": 0.4,
          "blend": "overlay",
          "color1": "#1a1005",
          "color2": "#1d1205",
          "color3": "#7a3d12",
          "color4": "#fff4d6"
        },
        "optics": {
          "enabled": true,
          "chromatic": 0,
          "barrel": 0,
          "prism": 0,
          "softness": 0.1
        },
        "glass": {
          "enabled": true,
          "mode": "frosted",
          "refraction": 0.59,
          "blur": 1.2,
          "bump": 0.25
        },
        "pixelate": {
          "enabled": true,
          "mode": "square",
          "size": 12,
          "rows": 128
        },
        "grain": {
          "enabled": true,
          "mode": "additive",
          "amount": 0.19,
          "size": 1
        },
        "adjust": {
          "enabled": true,
          "brightness": 0.1,
          "contrast": 1.3,
          "saturation": 1.25
        },
        "aspect": "4:3",
        "animate": true,
        "speed": 1
      },
      "pryzm": {
        "studioUrl": "https://pryzm.design/studio?look=3bb80b51-1f4d-45fe-b2df-900bccb4caa5",
        "animationSpeed": "1.0x",
        "gradientStops": [
          "#1a1005",
          "#1d1205",
          "#7a3d12",
          "#e08e2f",
          "#ffcf5c",
          "#fff4d6"
        ],
        "effects": {
          "Image": {
            "enabled": true,
            "blendMode": "Overlay",
            "blur": 0,
            "scale": 1.67,
            "positionX": 0,
            "positionY": 0,
            "brightness": 0,
            "contrast": 1,
            "saturation": 1,
            "exposure": 0,
            "filter": "None"
          },
          "Gradient": {
            "shape": "Radial",
            "opacity": "65%",
            "centerX": 0.5,
            "centerY": 0.5,
            "warp": 1.75,
            "flow": 0.42,
            "scale": 3.21,
            "detail": 3,
            "contrast": 0.5
          },
          "Optics": {
            "softness": 0.45,
            "aberration": 0
          },
          "Glass": {
            "mode": "Frosted Glass",
            "amount": 0.59,
            "scale": 2,
            "bumpiness": 1
          },
          "Pixelate": {
            "enabled": true,
            "size": 128
          },
          "Grain": {
            "enabled": true,
            "amount": 0.12,
            "size": 1,
            "blend": "Additive"
          }
        }
      }
    },
    {
      "id": "pryzm-scarlet-grit",
      "pryzmId": "aad7b7ea-939c-4f2f-8c3d-e669bfb72f85",
      "title": "Scarlet Grit",
      "savedDate": "2026-08-10",
      "savedLabel": "Aug 10",
      "sourceImage": null,
      "aspectRatio": "4:3",
      "pryzmAspectLabel": "Landscape (4:3)",
      "tag": "Pryzm · Reeded",
      "swatches": [
        "#1f2421",
        "#216869",
        "#49a078",
        "#9cc5a1",
        "#dce1de"
      ],
      "note": "",
      "state": {
        "gradient": {
          "enabled": true,
          "mode": "radial",
          "stops": [
            "#1f2421",
            "#216869",
            "#49a078",
            "#9cc5a1",
            "#dce1de"
          ],
          "centerX": 0.5,
          "centerY": 0.5,
          "warp": 0,
          "flow": 0,
          "scale": 1,
          "detail": 6,
          "contrast": 1.75,
          "opacity": 1,
          "reach": 4.5,
          "color1": "#1f2421",
          "color2": "#216869",
          "color3": "#49a078",
          "color4": "#dce1de"
        },
        "optics": {
          "enabled": true,
          "chromatic": 0,
          "barrel": 0,
          "prism": 0,
          "softness": 0.3
        },
        "blobs": {
          "enabled": true,
          "count": 3,
          "size": 0.22,
          "softness": 0.6,
          "speed": 0,
          "opacity": 0.85,
          "blend": "normal",
          "color1": "#216869",
          "color2": "#2a4a4a",
          "color3": "#216869"
        },
        "glass": {
          "enabled": true,
          "mode": "reeded",
          "ribs": 18,
          "refraction": 1.3,
          "highlight": 0,
          "shadow": 0.12
        },
        "halftone": {
          "enabled": true,
          "style": "rings",
          "cellSize": 3.7,
          "dotScale": 1.3,
          "staggerRows": false,
          "mode": "color",
          "paper": 0.2,
          "paperColor": "#ffffff",
          "emboss": 0,
          "over": true
        },
        "grain": {
          "enabled": true,
          "mode": "additive",
          "amount": 0.11,
          "size": 1
        },
        "aspect": "4:3",
        "animate": true,
        "speed": 1
      },
      "pryzm": {
        "studioUrl": "https://pryzm.design/studio?look=aad7b7ea-939c-4f2f-8c3d-e669bfb72f85",
        "animationSpeed": "1.0x",
        "gradientStops": [
          "#1f2421",
          "#216869",
          "#49a078",
          "#9cc5a1",
          "#dce1de"
        ],
        "effects": {
          "Gradient": {
            "shape": "Radial",
            "centerX": 0.5,
            "centerY": 0.5,
            "warp": 0,
            "flow": 0,
            "scale": 1,
            "detail": 6,
            "contrast": 1.75
          },
          "Optics": {
            "softness": 0.3,
            "aberration": 0
          },
          "Blobs": {
            "enabled": true,
            "layout": "Scatter",
            "count": 3,
            "shape": "Circle",
            "size": 0.23,
            "spread": 0.7,
            "softness": 1,
            "merge": 0.27,
            "blend": 0.77,
            "drift": 0
          },
          "Glass": {
            "mode": "Fluted Glass",
            "amount": 0.55,
            "strips": 18,
            "shadows": 0.3,
            "highlights": 0.12
          },
          "Halftone": {
            "enabled": true,
            "style": "Rings",
            "cellSize": "14px",
            "dotScale": 1,
            "staggerRows": false,
            "color": "Source",
            "paper": 0.2,
            "paperColor": "#ffffff",
            "emboss": 0
          },
          "Grain": {
            "enabled": true,
            "amount": 0.07,
            "size": 1,
            "blend": "Additive"
          }
        }
      }
    },
    {
      "id": "pryzm-brass-shard",
      "pryzmId": "ad82014f-ef89-45f7-8801-20fcfde7812d",
      "title": "Brass Shard",
      "savedDate": "2026-08-10",
      "savedLabel": "Aug 10",
      "sourceImage": "assets/pryzm-saves/brass-shard-source.png",
      "aspectRatio": "4:3",
      "pryzmAspectLabel": "Landscape (4:3)",
      "tag": "Pryzm · Image",
      "swatches": [
        "#120706",
        "#4a1410",
        "#9a2b22",
        "#d9553f",
        "#e8d8b8"
      ],
      "note": "",
      "state": {
        "media": {
          "enabled": true,
          "fit": "cover",
          "scale": 1,
          "panX": 0,
          "panY": 0,
          "opacity": 1
        },
        "gradient": {
          "enabled": false,
          "mode": "linear",
          "stops": [
            "#ffffff",
            "#ffffff"
          ],
          "angle": 62,
          "warp": 0.59,
          "flow": 0.08,
          "scale": 4,
          "detail": 5,
          "contrast": 1,
          "opacity": 1,
          "blend": "overlay",
          "color1": "#ffffff",
          "color2": "#ffffff",
          "color4": "#ffffff"
        },
        "glass": {
          "enabled": true,
          "mode": "frosted",
          "refraction": 0.64,
          "blur": 5,
          "bump": 0.8
        },
        "halftone": {
          "enabled": true,
          "style": "grid",
          "cellSize": 3,
          "dotScale": 1,
          "staggerRows": false,
          "mode": "color",
          "paper": 1,
          "paperColor": "#000000",
          "emboss": 1
        },
        "grain": {
          "enabled": true,
          "mode": "additive",
          "amount": 0.19,
          "size": 1
        },
        "adjust": {
          "enabled": true,
          "brightness": 0.07,
          "contrast": 1.2,
          "saturation": 1.35
        },
        "aspect": "4:3",
        "animate": true,
        "speed": 1
      },
      "pryzm": {
        "studioUrl": "https://pryzm.design/studio?look=ad82014f-ef89-45f7-8801-20fcfde7812d",
        "animationSpeed": "1.0x",
        "gradientStops": [
          "#ffffff",
          "#ffffff"
        ],
        "effects": {
          "Image": {
            "enabled": true,
            "blendMode": "Overlay",
            "blur": 0.09,
            "scale": 1,
            "positionX": 0,
            "positionY": 0,
            "brightness": 0,
            "contrast": 1,
            "saturation": 1,
            "exposure": 0,
            "filter": "Cool"
          },
          "Gradient": {
            "shape": "Linear",
            "opacity": "100%",
            "angle": 62,
            "warp": 0.59,
            "flow": 0.08,
            "scale": 4,
            "detail": 5,
            "contrast": 1
          },
          "Glass": {
            "mode": "Frosted Glass",
            "amount": 0.64,
            "scale": 27,
            "bumpiness": 0.48
          },
          "Halftone": {
            "enabled": true,
            "style": "Uniform grid",
            "cellSize": "4px",
            "dotScale": 1,
            "staggerRows": false,
            "color": "Source",
            "paper": 1,
            "paperColor": "#000000",
            "emboss": 1
          },
          "Grain": {
            "enabled": true,
            "amount": 0.12,
            "size": 1,
            "blend": "Additive"
          }
        }
      }
    },
    {
      "id": "pryzm-moss-haze",
      "pryzmId": "e30f8ffe-7cdf-43d0-9b52-01b1f9daf133",
      "title": "Moss Haze",
      "savedDate": "2026-08-10",
      "savedLabel": "Aug 10",
      "sourceImage": null,
      "aspectRatio": "fill",
      "pryzmAspectLabel": "Full",
      "tag": "Pryzm · Pixel haze",
      "swatches": [
        "#513b56",
        "#525174",
        "#348aa7",
        "#5dd39e",
        "#bce784"
      ],
      "note": "",
      "state": {
        "gradient": {
          "enabled": true,
          "mode": "radial",
          "stops": [
            "#513b56",
            "#525174",
            "#348aa7",
            "#5dd39e",
            "#bce784"
          ],
          "centerX": 0.6,
          "centerY": 0.2,
          "warp": 2,
          "flow": 0,
          "scale": 1.1,
          "detail": 4,
          "contrast": 1,
          "opacity": 1,
          "reach": 1.45,
          "bias": 0.1,
          "color1": "#513b56",
          "color2": "#525174",
          "color3": "#348aa7",
          "color4": "#bce784"
        },
        "glass": {
          "enabled": true,
          "mode": "frosted",
          "refraction": 1,
          "blur": 4,
          "bump": 1
        },
        "pixelate": {
          "enabled": true,
          "mode": "square",
          "size": 12,
          "rows": 64
        },
        "grain": {
          "enabled": true,
          "mode": "additive",
          "amount": 0.16,
          "size": 1
        },
        "aspect": "fill",
        "animate": true,
        "speed": 1
      },
      "pryzm": {
        "studioUrl": "https://pryzm.design/studio?look=e30f8ffe-7cdf-43d0-9b52-01b1f9daf133",
        "animationSpeed": "1.0x",
        "gradientStops": [
          "#513b56",
          "#525174",
          "#348aa7",
          "#5dd39e",
          "#bce784"
        ],
        "effects": {
          "Gradient": {
            "shape": "Radial",
            "centerX": 0.6,
            "centerY": 0.2,
            "warp": 2,
            "flow": 0,
            "scale": 1,
            "detail": 2,
            "contrast": 1
          },
          "Glass": {
            "mode": "Frosted Glass",
            "amount": 1,
            "scale": 16,
            "bumpiness": 1
          },
          "Pixelate": {
            "enabled": true,
            "size": 64
          },
          "Grain": {
            "enabled": true,
            "amount": 0.1,
            "size": 1,
            "blend": "Additive"
          }
        }
      }
    },
    {
      "id": "pryzm-arctic-ribbed",
      "pryzmId": "9f8d1c1f-5b1d-4700-8028-135860ea31cc",
      "title": "Arctic Ribbed",
      "savedDate": "2026-08-10",
      "savedLabel": "Aug 10",
      "sourceImage": null,
      "aspectRatio": "4:3",
      "pryzmAspectLabel": "Landscape (4:3)",
      "tag": "Pryzm · Ribbed",
      "swatches": [
        "#191528",
        "#3c162f",
        "#5c162e",
        "#7c162e",
        "#110e1b"
      ],
      "note": "",
      "state": {
        "gradient": {
          "enabled": true,
          "mode": "radial",
          "stops": [
            "#191528",
            "#3c162f",
            "#5c162e",
            "#7c162e",
            "#110e1b"
          ],
          "centerX": 0.6,
          "centerY": 0.2,
          "warp": 2,
          "flow": 0,
          "scale": 1.2,
          "detail": 3,
          "contrast": 1.3,
          "opacity": 1,
          "reach": 1,
          "color1": "#191528",
          "color2": "#3c162f",
          "color3": "#5c162e",
          "color4": "#110e1b"
        },
        "blobs": {
          "enabled": true,
          "count": 4,
          "size": 0.3,
          "softness": 0.95,
          "speed": 0,
          "opacity": 0.25,
          "blend": "normal",
          "color1": "#5c162e",
          "color2": "#7c162e",
          "color3": "#3c162f"
        },
        "waves": {
          "enabled": true,
          "mode": "ripple",
          "amplitude": 6,
          "frequency": 2.5,
          "speed": 0
        },
        "glass": {
          "enabled": true,
          "mode": "frosted",
          "refraction": 0.85,
          "blur": 1.6,
          "bump": 0.4
        },
        "plaid": {
          "enabled": true,
          "mode": "lines",
          "columnSize": 21,
          "rowSize": 0,
          "columnStrength": 0.75,
          "rowStrength": 0,
          "bandWidth": 0.1,
          "angle": 0,
          "paper": 0,
          "blend": "screen",
          "colorMode": "source"
        },
        "grain": {
          "enabled": true,
          "mode": "additive",
          "amount": 0.14,
          "size": 1
        },
        "aspect": "4:3",
        "animate": true,
        "speed": 1
      },
      "pryzm": {
        "studioUrl": "https://pryzm.design/studio?look=9f8d1c1f-5b1d-4700-8028-135860ea31cc",
        "animationSpeed": "1.0x",
        "gradientStops": [
          "#191528",
          "#3c162f",
          "#5c162e",
          "#7c162e",
          "#110e1b"
        ],
        "effects": {
          "Gradient": {
            "shape": "Radial",
            "centerX": 0.6,
            "centerY": 0.2,
            "warp": 2,
            "flow": 0,
            "scale": 1,
            "detail": 2,
            "contrast": 1
          },
          "Waves": {
            "enabled": true,
            "displace": 0.45,
            "frequency": 0.3,
            "sharpness": 0.6,
            "phase": 0,
            "falloff": 0.6,
            "originX": 0.5,
            "originY": 0.5
          },
          "Blobs": {
            "enabled": true,
            "layout": "Scatter",
            "count": 4,
            "shape": "Circle",
            "size": 0.5,
            "spread": 0.6,
            "softness": 0.95,
            "merge": 1,
            "blend": 0.65,
            "drift": 0
          },
          "Glass": {
            "mode": "Frosted Glass",
            "amount": 0.85,
            "scale": 8,
            "bumpiness": 0.7
          },
          "Plaid": {
            "enabled": true,
            "columnSize": "96px",
            "rowSize": "200px",
            "columnStrength": 1,
            "rowStrength": 0,
            "bandWidth": 0.1,
            "angle": 0,
            "paper": 0,
            "blendMode": "Screen",
            "color": "Source"
          },
          "Grain": {
            "enabled": true,
            "amount": 0.09,
            "size": 1,
            "blend": "Additive"
          }
        }
      }
    },
    {
      "id": "pryzm-arctic-pane",
      "pryzmId": "f334ee52-d601-435a-b6fb-e69212e39655",
      "title": "Arctic Pane",
      "savedDate": "2026-08-10",
      "savedLabel": "Aug 10",
      "sourceImage": null,
      "aspectRatio": "4:3",
      "pryzmAspectLabel": "Landscape (4:3)",
      "tag": "Pryzm · Pane",
      "swatches": [
        "#386641",
        "#6a994e",
        "#a7c957",
        "#f2e8cf",
        "#606c38"
      ],
      "note": "",
      "state": {
        "gradient": {
          "enabled": true,
          "mode": "radial",
          "stops": [
            "#386641",
            "#6a994e",
            "#a7c957",
            "#f2e8cf",
            "#606c38"
          ],
          "centerX": 0.48,
          "centerY": 0.4,
          "warp": 0,
          "flow": 0,
          "scale": 1,
          "detail": 2,
          "contrast": 1,
          "opacity": 1,
          "reach": 1.5,
          "color1": "#386641",
          "color2": "#6a994e",
          "color3": "#a7c957",
          "color4": "#606c38"
        },
        "optics": {
          "enabled": true,
          "chromatic": 0,
          "barrel": 0,
          "prism": 0,
          "softness": 1
        },
        "glass": {
          "enabled": true,
          "mode": "reeded",
          "ribs": 16,
          "refraction": 1.3,
          "highlight": 0.05,
          "shadow": 0.5
        },
        "pixelate": {
          "enabled": true,
          "mode": "square",
          "size": 12,
          "rows": 256
        },
        "dither": {
          "enabled": true,
          "algorithm": "levels",
          "matrix": "bayer4",
          "scale": 2,
          "levels": 6,
          "strength": 0.35,
          "quantize": "luma"
        },
        "grain": {
          "enabled": true,
          "mode": "additive",
          "amount": 0.19,
          "size": 1
        },
        "aspect": "4:3",
        "animate": true,
        "speed": 1
      },
      "pryzm": {
        "studioUrl": "https://pryzm.design/studio?look=f334ee52-d601-435a-b6fb-e69212e39655",
        "animationSpeed": "1.0x",
        "gradientStops": [
          "#386641",
          "#6a994e",
          "#a7c957",
          "#f2e8cf",
          "#606c38"
        ],
        "effects": {
          "Gradient": {
            "shape": "Radial",
            "centerX": 0.48,
            "centerY": 0.25,
            "warp": 0,
            "flow": 0,
            "scale": 1,
            "detail": 2,
            "contrast": 1
          },
          "Optics": {
            "softness": 1,
            "aberration": 0
          },
          "Glass": {
            "mode": "Fluted Glass",
            "amount": 0.53,
            "strips": 16,
            "shadows": 0.5,
            "highlights": 0.13
          },
          "Pixelate": {
            "enabled": true,
            "size": 256
          },
          "Dither": {
            "enabled": true,
            "algorithm": "Ordered",
            "matrixSize": "4x4",
            "patternScale": 2,
            "colorLevels": 6,
            "strength": 1,
            "quantize": "Luma"
          },
          "Grain": {
            "enabled": true,
            "amount": 0.12,
            "size": 1,
            "blend": "Additive"
          }
        }
      }
    }
  ]
};
