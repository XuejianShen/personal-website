var RESEARCH_PROJECTS = [
  {
    "id": "sidm-elastic",
    "title": "Elastic SIDM Models",
    "category": "sidm",
    "order": 1,
    "description": "The simplest configuration of SIDM is elastic SIDM. Although it has been studied for decades in literature, the late core-collapse phase of SIDM haloes is still challenging to model. We did a series works to study the core-collapse in special flavors of elastic SIDM models, featuring resonances in self-interaction cross-sections. We have also considered the impact of prompt cusps on the core-collapse of SIDM",
    "paperLinks": [
      {
        "label": "Tran+2024",
        "url": "https://ui.adsabs.harvard.edu/abs/2024PhRvD.110d3048T/abstract"
      },
      {
        "label": "Tran, Shen+2025",
        "url": "https://ui.adsabs.harvard.edu/abs/2025PhRvD.112h3003T/abstract"
      },
      {
        "label": "Tran+2026",
        "url": "https://ui.adsabs.harvard.edu/abs/2025arXiv251200145T/abstract"
      }
    ],
    "image": ""
  },
  {
    "id": "sidm-dissipative",
    "title": "Dissipative SIDM Models",
    "category": "sidm",
    "order": 2,
    "description": "Most of the previous studies on SIDM focused on elastic dark matter self-interactions. However, in many particle physics realizations of SIDM, dark matter has inelastic (or specifically dissipative) self-interactions. The impact of dissipative processes of dark matter has not yet been explored in the context of cosmological structure formation. This motivates us to conduct the first cosmological hydrodynamical simulations in dissipative SIDM, with the inclusion of the state-of-the-art model for baryonic physics. We find apparently more concentrated dark matter distributions at halo centers, driven by a dark subsonic cooling flow. This is in contrast with the baryonic feedback produced cores in the vanilla CDM model. DSIDM models feature a power-law-like density profile with the asymptotic slope &minus;3/2, regardless of the effective interaction cross-section. The neutral gas/stellar disks are promoted in dSIDM models.",
    "paperLinks": [
      {
        "label": "Shen+2021",
        "url": "https://ui.adsabs.harvard.edu/abs/2021MNRAS.506.4421S/abstract"
      },
      {
        "label": "Shen+2024",
        "url": "https://ui.adsabs.harvard.edu/abs/2024ApJ...966..131S/abstract"
      }
    ],
    "image": "dSIDM_dark.png"
  },
  {
    "id": "sidm-clusters",
    "title": "Cluster-Scale Constraints",
    "category": "sidm",
    "order": 3,
    "description": "Galaxy clusters with the typical halo mass &gtrsim;10<sup>14</sup>M<sub>&odot;</sub> are ideal environments to study dark matter interactions. The thermal averaged interaction rates of dark matter (either self-interaction or baryon-scattering) linearly scale with the velocity dispersion of dark matter particles, which are an order of magnitude higher than e.g. the Milky Way value. In fact, the observation of \"bullet\"-like merging clusters provided strong constraints on potential dark matter&ndash;baryon or dark matter self-interactions. We compiled a sample of morphologically relaxed clusters in the Chandra and ROSAT archive, and confronted them with hydro simulations.",
    "paperLinks": [
      {
        "label": "Shen+2022",
        "url": "https://ui.adsabs.harvard.edu/abs/2022MNRAS.516.1302S/abstract"
      }
    ],
    "image": ""
  },
  {
    "id": "sidm-early-universe",
    "title": "Early-Universe Constraints",
    "category": "sidm",
    "order": 4,
    "description": "This follows the <a href=\"https://ui.adsabs.harvard.edu/abs/2018MNRAS.477.2886L/abstract\">ETHOS study</a> of high-redshift observables in the SIDM model featuring dark acoustic oscillations. In 2023, a <a href=\"https://ui.adsabs.harvard.edu/abs/2023arXiv230406742S/abstract\">follow-up project</a> using the THESAN simulation of the epoch of reionization Universe was carried out to study early structure formation in alternative dark matter models. Another interesting topic is the seeding of supermassive black holes (SMBHs) in the early Universe with dissipative dark matter. <a href=\"https://ui.adsabs.harvard.edu/abs/2021JCAP...07..039X/abstract\">Our study</a> showed that, with appropriate choice of parameters, a hit-and-stick type of dissipative dark matter (e.g. asymmetric dark matter nuggets) can collapse to massive SMBH seeds in rare, massive haloes, which could be the progenitors for the observed billion solar mass quasars at z&gtrsim;7.",
    "paperLinks": [
      {
        "label": "Shen+2024",
        "url": "https://ui.adsabs.harvard.edu/abs/2024MNRAS.527.2835S/abstract"
      },
      {
        "label": "Xiao & Shen 2021",
        "url": "https://ui.adsabs.harvard.edu/abs/2021JCAP...07..039X/abstract"
      },
      {
        "label": "Shen+2025",
        "url": "https://ui.adsabs.harvard.edu/abs/2025arXiv250400075S/abstract"
      }
    ],
    "image": ""
  },
  {
    "id": "sidm-atomic-dm",
    "title": "Atomic Dark Matter",
    "category": "sidm",
    "order": 5,
    "description": "Atomic dark matter is a natural category of dissipative SIDM models. It represents a more realistic hidden sector which mimics the electromagnetic sector of the standard model. We implemented atomic dark matter in the simulation code GIZMO and performed the first cosmological simulation of galaxy formation in atomic dark matter.",
    "paperLinks": [
      {
        "label": "Roy, Shen+2023",
        "url": "https://ui.adsabs.harvard.edu/abs/2023ApJ...954L..40R/abstract"
      },
      {
        "label": "Roy, Shen+2025",
        "url": "https://ui.adsabs.harvard.edu/abs/2025ApJ...982..175R/abstract"
      }
    ],
    "image": ""
  },
  {
    "id": "sidm-code",
    "title": "The next generation code for SIDM",
    "category": "sidm",
    "order": 6,
    "description": "We have developed a new module for SIDM simulations in the cosmological multi-physics code AREPO-2. This new module will be flexible in both the numerical algorithms and the SIDM physics inputs. It will also yield orders of magnitudes improvements in performance on HPC systems and higher accuracy in the core-collapse phase of SIDM haloes.",
    "paperLinks": [
      {
        "label": "Zier, Shen+2026",
        "url": "https://scixplorer.org/abs/2026MNRAS.552g1674Z/abstract"
      }
    ],
    "image": "SIDM-Schematic-communication.png"
  },
  {
    "id": "axion-miniclusters",
    "title": "Axion Miniclusters",
    "category": "axions",
    "order": 1,
    "description": "In the post-inflationary scenario, the axion field can take different values within patches that are initially out of causal contact, but that today populate the volume enclosed by our Hubble horizon. In this scenario, isocurvature fluctuations in the PQ field sourced in this way will lead to the formation of (sub-)Earth-mass miniclusters. We aim at building a semi-analytical model to predict the relic abundance of these objects in the Milky Way environment and simulating potential observables.",
    "paperLinks": [
      {
        "label": "Shen+2024",
        "url": "https://ui.adsabs.harvard.edu/abs/2024ApJ...962....9S/abstract"
      }
    ],
    "image": ""
  },
  {
    "id": "fuzzy-dark-matter",
    "title": "Fuzzy Dark Matter",
    "category": "axions",
    "order": 2,
    "description": "A natural extension of axions to lower mass limit is fuzzy dark matter, whose mass can be as low as 10<sup>&minus;22</sup>eV. Quantum mechanical effects start to matter even at galactic scales (the de Broglie wavelength &lambda; &sim; kpc). This could have implications for solving small-scale \"crisis\" of &Lambda;CDM. In addition, the effective quantum pressure from fuzzy dark matter could wash out small-scale fluctuations in the initial power spectrum and affect early structure formation.",
    "paperLinks": [
      {
        "label": "Mocz+2020",
        "url": "https://ui.adsabs.harvard.edu/abs/2020MNRAS.494.2027M/abstract"
      }
    ],
    "image": ""
  },
  {
    "id": "early-dark-energy",
    "title": "Early Dark Energy",
    "category": "axions",
    "order": 3,
    "description": "A special type of axion-like particles can behave as dark energy in the early Universe while quickly diluting at late times. This early dark energy has been proposed as a solution to the Hubble tension. We recently showed that it can also accelerate the formation and evolution of early galaxies and explain many puzzles seen by JWST at cosmic dawn.",
    "paperLinks": [
      {
        "label": "Shen+2024",
        "url": "https://ui.adsabs.harvard.edu/abs/2024MNRAS.533.3923S/abstract"
      },
      {
        "label": "Shen+2026",
        "url": "https://ui.adsabs.harvard.edu/abs/2025arXiv250919427S/abstract"
      }
    ],
    "image": ""
  },
  {
    "id": "uv-variability",
    "title": "Non-equilibrium view of galaxies at Cosmic Dawn",
    "category": "highz_galaxies",
    "order": 1,
    "description": "During its Early-Science and Cycle-1 observations, the JWST uncovered an unexpectedly high number of UV-bright galaxies at the cosmic dawn. This discovery challenges many established theoretical models of galaxy formation. We suggested that the overlooked variability in galaxy UV luminosity, due to e.g. episodic star formation, may resolve this tension. Our proposition is compatible with the current galaxy formation framework and is grounded in plausible physical phenomena. Since its introduction, this theory has garnered significant interest in the scientific community, with numerous groups exploring its validity. Working in tandem with the FIRE simulation group, we became the first to verify the effectiveness of this concept. This is also the first simulation that reproduces the abundance of UV bright galaxies found by JWST. The bursty star-formation in particular has many more implications on the morphological diversity, chemical enrichment patterns, and escape of ionizing photons of early galaxies.",
    "paperLinks": [
      {
        "label": "Shen+2023",
        "url": "https://ui.adsabs.harvard.edu/abs/2023MNRAS.525.3254S/abstract"
      },
      {
        "label": "Sun, Shen+2023",
        "url": "https://ui.adsabs.harvard.edu/abs/2023ApJ...955L..35S/abstract"
      },
      {
        "label": "Hopkins, Shen+2023",
        "url": "https://ui.adsabs.harvard.edu/abs/2023MNRAS.525.2241H/abstract"
      }
    ],
    "image": "parameter_space.jpeg"
  },
  {
    "id": "tng-predictions",
    "title": "High-redshift Predictions from IllustrisTNG",
    "category": "highz_galaxies",
    "order": 2,
    "description": "A series of papers on high-redshift galaxies, based on the IllustrisTNG simulation, the dust radiative transfer calculation using SKIRT and a dust model calibrated with compiled UV luminosity function data at z=4&ndash;10. In Paper I, we presented this framework for mock JWST predictions from simulations, and made predictions on the UV luminosity functions and the JWST NIRCam apparent band luminosity functions. In Paper II, we made predictions on the emission line luminosity functions (H&alpha; and H&beta; + [O&nbsp;III]), spectral indices (D4000) and dust attenuation curves of high-redshift galaxies. In Paper III, we extended the prediction to FIR wavelengths, with a more realistic treatment of dust grain size distribution and non-local thermal effects.",
    "paperLinks": [
      {
        "label": "Vogelsberger, Shen+2020)",
        "url": "https://ui.adsabs.harvard.edu/abs/2020MNRAS.492.5167V/abstract"
      },
      {
        "label": "Shen+2020",
        "url": "https://ui.adsabs.harvard.edu/abs/2020MNRAS.495.4747S/abstract"
      },
      {
        "label": "Shen+2022",
        "url": "https://ui.adsabs.harvard.edu/abs/2022MNRAS.510.5560S/abstract"
      }
    ],
    "image": "TNG_protocluster.png"
  },
  {
    "id": "thesan-hr",
    "title": "Alternative Cosmological Models",
    "category": "highz_galaxies",
    "order": 3,
    "description": "Early Universe is also an interesting test ground for physics beyond the standard LCDM framework. For example, many models imply modifications to the small-scale power spectrum of cosmic density fluctuations, which will inevitably affect the assembly of early galaxies. We have experimented with warm dark matter and the SIDM model with dark acoustic oscillations in a small-volume simulation within the THESAN simulation framework. Notably, the simulations include the recipe for sourcing ionizing photons, on-the-fly radiative transfer calculations and a hydrogen chemical-solver for reionization, which allow us to study the interplay between non-equilibrium reionization process and alternative dark matter physics. More recently, we have studied a cosmological model with early dark energy. It acts a potential joint solution to the Hubble tension and many puzzles regarding bright and massive galaxies found by JWST.",
    "paperLinks": [
      {
        "label": "Shen+2023",
        "url": "https://ui.adsabs.harvard.edu/abs/2023arXiv230406742S/abstract"
      },
      {
        "label": "Shen+2026",
        "url": "https://ui.adsabs.harvard.edu/abs/2025arXiv250919427S/abstract"
      }
    ],
    "image": ""
  },
  {
    "id": "thesan-zoom",
    "title": "The THESAN-ZOOM Campaign",
    "category": "highz_galaxies",
    "order": 4,
    "description": "THESAN-ZOOM is a new suite of cosmological radiation-hydrodynamic zoom-in simulations targeting galaxies at z>3. It includes a wide array of physics build upon the SMUGGLE galaxy formation model that can resolve the explicit star-formation and feedback processes in a multiphase interstellar medium. THESAN-ZOOM further coupled it with on-the-fly radiative transfer and non-equilibrium thermo-chemistry along with, for the first time, fully self-consistent treatment of local ionizing photon background during the epoch of reionization. I have been a core member of the project and led the first wave of analyses on star-formation efficiencies in early galaxies. Universal star-formation laws emerge from these simulations with lots of implications for JWST observations.",
    "paperLinks": [
      {
        "label": "Intro Paper (Kannan+2025)",
        "url": "https://ui.adsabs.harvard.edu/abs/2025OJAp....8E.153K/abstract"
      },
      {
        "label": "Shen+2025",
        "url": "https://ui.adsabs.harvard.edu/abs/2026MNRAS.545f2119S/abstract"
      },
      {
        "label": "Wang, Shen+2025",
        "url": "https://ui.adsabs.harvard.edu/abs/2025MNRAS.544.2675W/abstract"
      }
    ],
    "image": "thesan-zoom-gas.png"
  },
  {
    "id": "lumina",
    "title": "The Lumina Campaign",
    "category": "highz_galaxies",
    "order": 5,
    "description": "Lumina is a large-volume cosmological radiation-hydrodynamic simulation of our universe spanning the epoch of hydrogen and helium reionization with 432 billion resolution elements. It is one of the largest hydrodynamic simulation ever achieved and is the first to self-consistently model hundreds of millions of galaxies and supermassive black holes (SMBHs) along with their impact on the intergalactic medium. In one of the first release papers of Lumina, I present an semi-empirical model to explain the demographics of active galactic nuclei (AGN) at z>=3, including the mysterious Little Red Dots uncovered by JWST.",
    "paperLinks": [
      {
        "label": "Intro Paper (Zier+2026)",
        "url": "https://scixplorer.org/abs/2026arXiv260515310Z/abstract"
      },
      {
        "label": "Shen+2026",
        "url": "https://scixplorer.org/abs/2026arXiv260524112S/abstract"
      }
    ],
    "image": "whole_with_zoom_callout.png"
  },
  {
    "id": "quasar-luminosity-function",
    "title": "Bolometric Quasar Luminosity Functions",
    "category": "smbh",
    "order": 1,
    "description": "We have compiled a large dataset of quasar luminosity function measurements in far-UV, optical, X-ray, IR bands, and through emission lines in the past four decades. The observational data is paired with an updated quasar SED model, an updated extinction model based on the hydrogen column density distribution in Ueda et al. 2014 and a new bolometric correction function. We construct a new model for the bolometric quasar luminosity function that extends out to redshift 7. A <a href=\"https://bitbucket.org/ShenXuejian/quasarlf/src/master/\">public tool</a> is available for computing bolometric/observed band luminosity functions of quasars across a wide redshift range. The evolutionary pattern of the bolometric QLF can be interpreted as an early phase likely dominated by the hierarchical assembly of structures and a late phase likely dominated by the quenching of galaxies. In a recent paper, I present an amendment of this model to include the Little Red Dots uncovered by JWST and fit them into a unified framework for cosmological evolution of AGN.",
    "paperLinks": [
      {
        "label": "Shen+2020",
        "url": "https://ui.adsabs.harvard.edu/abs/2020MNRAS.495.3252S/abstract"
      },
      {
        "label": "Shen+2026",
        "url": "https://scixplorer.org/abs/2026arXiv260524112S/abstract"
      }
    ],
    "image": "QLF/sed.png"
  },
  {
    "id": "dsidm-seeding",
    "title": "Seeding SMBHs with Dissipative SIDM",
    "category": "smbh",
    "order": 2,
    "description": "Together with Huangyu Xiao, now a joint fellow at Harvard and Boston University, we consider the seeding of supermassive black holes (SMBHs) in the early Universe with dissipative dark matter. Our study showed that, with appropriate choice of parameters, a hit-and-stick type of dissipative dark matter (e.g. asymmetric dark matter nuggets) can collapse to massive SMBH seeds in rare, massive haloes, which could be the progenitors for the observed billion solar mass quasars at z&gtrsim;7. This exotic seeding scenario will give rise to completely different assembly history of early SMBHs and quasar activities. In a follow-up study with Tingwei Shen, we explored the implications for little red dots and gravitational wave signatures.",
    "paperLinks": [
      {
        "label": "Xiao & Shen 2021",
        "url": "https://ui.adsabs.harvard.edu/abs/2021JCAP...07..039X/abstract"
      },
      {
        "label": "Shen T. & Shen 2025",
        "url": "https://scixplorer.org/abs/2025arXiv250400075S/abstract"
      }
    ],
    "image": ""
  }
];
