/* Sub-pixel and glow filters measured per text run (tools/fit_text_gamma.py, fit_text_halo.py). */
export function Filters() {
  return (
    <svg className="absolute size-0" aria-hidden="true" focusable="false">
      <defs>
        <defs>
          <filter
            id="vym4s15a90"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="-0.075 0.575 0.575 -0.075 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="0.9" exponent="1" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym4s30h10g110a90"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.015 -0.18 0.015 -0.065 0.78 -0.065 -0.065 0.78 -0.065 0.015 -0.18 0.015 0 0 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="0.9" exponent="1.1" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym4s45h10obbeb33"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0225 -0.27 0.0225 -0.0725 0.87 -0.0725 -0.0725 0.87 -0.0725 0.0225 -0.27 0.0225 0 0 0"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0225 -0.27 0.0225 -0.0725 0.87 -0.0725 -0.0725 0.87 -0.0725 0.0225 -0.27 0.0225 0 0 0"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#bbeb33" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt" />
            </feMerge>
          </filter>
          <filter
            id="vym3s15h10ob6e730"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0056 -0.0675 0.0056 -0.0394 0.4725 -0.0394 -0.0756 0.9075 -0.0756 0.0094 -0.1125 0.0094 0 0 0"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0056 -0.0675 0.0056 -0.0394 0.4725 -0.0394 -0.0756 0.9075 -0.0756 0.0094 -0.1125 0.0094 0 0 0"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#b6e730" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt" />
            </feMerge>
          </filter>
          <filter
            id="vym3s30g120a110"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="-0.1125 0.4125 0.8875 -0.1875 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.1" exponent="1.2" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym3s30g140a105"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="-0.1125 0.4125 0.8875 -0.1875 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.05" exponent="1.4" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym3s30g140a110"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="-0.1125 0.4125 0.8875 -0.1875 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.1" exponent="1.4" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym3s30g160a140"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="-0.1125 0.4125 0.8875 -0.1875 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.4" exponent="1.6" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym3s30h10g140a105"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0112 -0.135 0.0112 -0.0413 0.495 -0.0413 -0.0887 1.065 -0.0887 0.0188 -0.225 0.0188 0 0 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.05" exponent="1.4" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym3s30h20o0b1228"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0225 -0.1575 0.0225 -0.0825 0.5775 -0.0825 -0.1775 1.2425 -0.1775 0.0375 -0.2625 0.0375 0 0 0"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0225 -0.1575 0.0225 -0.0825 0.5775 -0.0825 -0.1775 1.2425 -0.1775 0.0375 -0.2625 0.0375 0 0 0"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#0b1228" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt" />
            </feMerge>
          </filter>
          <filter
            id="vym3s30h20o0d162a"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0225 -0.1575 0.0225 -0.0825 0.5775 -0.0825 -0.1775 1.2425 -0.1775 0.0375 -0.2625 0.0375 0 0 0"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0225 -0.1575 0.0225 -0.0825 0.5775 -0.0825 -0.1775 1.2425 -0.1775 0.0375 -0.2625 0.0375 0 0 0"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#0d162a" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt" />
            </feMerge>
          </filter>
          <filter
            id="vym3s45g160a115"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="-0.1688 0.4312 1.0188 -0.2812 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.15" exponent="1.6" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym3s45h10o0f182d"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0169 -0.2025 0.0169 -0.0431 0.5175 -0.0431 -0.1019 1.2225 -0.1019 0.0281 -0.3375 0.0281 0 0 0"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0169 -0.2025 0.0169 -0.0431 0.5175 -0.0431 -0.1019 1.2225 -0.1019 0.0281 -0.3375 0.0281 0 0 0"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#0f182d" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt" />
            </feMerge>
          </filter>
          <filter
            id="vym2s15a90"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="-0.0375 0.2125 0.9375 -0.1125 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="0.9" exponent="1" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym2s15h10g90a95oade1fb"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0037 -0.045 0.0037 -0.0213 0.255 -0.0213 -0.0938 1.125 -0.0938 0.0112 -0.135 0.0112 0 0 0"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feComponentTransfer in="txt" result="txt2">
              <feFuncA type="gamma" amplitude="0.95" exponent="0.9" />
            </feComponentTransfer>
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0037 -0.045 0.0037 -0.0213 0.255 -0.0213 -0.0938 1.125 -0.0938 0.0112 -0.135 0.0112 0 0 0"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#ade1fb" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt2" />
            </feMerge>
          </filter>
          <filter
            id="vym2s15h10a95"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0037 -0.045 0.0037 -0.0213 0.255 -0.0213 -0.0938 1.125 -0.0938 0.0112 -0.135 0.0112 0 0 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="0.95" exponent="1" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vym2s15h10"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0.0037 -0.045 0.0037 -0.0213 0.255 -0.0213 -0.0938 1.125 -0.0938 0.0112 -0.135 0.0112 0 0 0"
              edgeMode="duplicate"
            />
          </filter>
          <filter
            id="vyp0g140a150"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 0 1 0 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.5" exponent="1.4" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vyp1g90a120"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 0 0.875 0.125 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.2" exponent="0.9" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vyp1"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 0 0.875 0.125 0"
              edgeMode="duplicate"
            />
          </filter>
          <filter
            id="vyp1g130a150"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 0 0.875 0.125 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.5" exponent="1.3" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vyp1h10g115a120"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0 0 0 0 0 0 -0.0875 1.05 -0.0875 -0.0125 0.15 -0.0125 0 0 0"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.2" exponent="1.15" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vyp1s15a110"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.1313 1.1187 0.0312 -0.0187"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.1" exponent="1" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vyp1s15h10"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0 0 0 0.0131 -0.1575 0.0131 -0.1119 1.3425 -0.1119 -0.0031 0.0375 -0.0031 0.0019 -0.0225 0.0019"
              edgeMode="duplicate"
            />
          </filter>
          <filter
            id="vyp2s15"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.1125 0.9375 0.2125 -0.0375"
              edgeMode="duplicate"
            />
          </filter>
          <filter
            id="vyp2s15g140a150"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.1125 0.9375 0.2125 -0.0375"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.5" exponent="1.4" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vyp2s30g90a95obbe7fa"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.225 1.125 0.175 -0.075"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feComponentTransfer in="txt" result="txt2">
              <feFuncA type="gamma" amplitude="0.95" exponent="0.9" />
            </feComponentTransfer>
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.225 1.125 0.175 -0.075"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#bbe7fa" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt2" />
            </feMerge>
          </filter>
          <filter
            id="vyp2s30g180a115of2f3f7"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.225 1.125 0.175 -0.075"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feComponentTransfer in="txt" result="txt2">
              <feFuncA type="gamma" amplitude="1.15" exponent="1.8" />
            </feComponentTransfer>
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.225 1.125 0.175 -0.075"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#f2f3f7" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt2" />
            </feMerge>
          </filter>
          <filter
            id="vyp2s30h10"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0 0 0 0.0225 -0.27 0.0225 -0.1125 1.35 -0.1125 -0.0175 0.21 -0.0175 0.0075 -0.09 0.0075"
              edgeMode="duplicate"
            />
          </filter>
          <filter
            id="vyp2s30h10od2f0fe"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0 0 0 0.0225 -0.27 0.0225 -0.1125 1.35 -0.1125 -0.0175 0.21 -0.0175 0.0075 -0.09 0.0075"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0 0 0 0.0225 -0.27 0.0225 -0.1125 1.35 -0.1125 -0.0175 0.21 -0.0175 0.0075 -0.09 0.0075"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#d2f0fe" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt" />
            </feMerge>
          </filter>
          <filter
            id="vyp3s30h10"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0 0 0 0.0188 -0.225 0.0188 -0.0887 1.065 -0.0887 -0.0413 0.495 -0.0413 0.0112 -0.135 0.0112"
              edgeMode="duplicate"
            />
          </filter>
          <filter
            id="vyp3s30h10g110a105"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0 0 0 0.0188 -0.225 0.0188 -0.0887 1.065 -0.0887 -0.0413 0.495 -0.0413 0.0112 -0.135 0.0112"
              edgeMode="duplicate"
            />
            <feComponentTransfer>
              <feFuncA type="gamma" amplitude="1.05" exponent="1.1" />
            </feComponentTransfer>
          </filter>
          <filter
            id="vyp3s45h10"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="3 5"
              kernelMatrix="0 0 0 0.0281 -0.3375 0.0281 -0.1019 1.2225 -0.1019 -0.0431 0.5175 -0.0431 0.0169 -0.2025 0.0169"
              edgeMode="duplicate"
            />
          </filter>
          <filter
            id="vyp4s15g160a125of1f4f8"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.075 0.575 0.575 -0.075"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feComponentTransfer in="txt" result="txt2">
              <feFuncA type="gamma" amplitude="1.25" exponent="1.6" />
            </feComponentTransfer>
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.075 0.575 0.575 -0.075"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#f1f4f8" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt2" />
            </feMerge>
          </filter>
          <filter
            id="vyp4s60g140a110of2f5fb"
            x="-20%"
            y="-100%"
            width="140%"
            height="300%"
            colorInterpolationFilters="sRGB"
          >
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.3 0.8 0.8 -0.3"
              edgeMode="duplicate"
              in="SourceGraphic"
              result="txt"
            />
            <feComponentTransfer in="txt" result="txt2">
              <feFuncA type="gamma" amplitude="1.1" exponent="1.4" />
            </feComponentTransfer>
            <feConvolveMatrix
              order="1 5"
              kernelMatrix="0 -0.3 0.8 0.8 -0.3"
              edgeMode="duplicate"
              in="SourceAlpha"
              result="a1"
            />
            <feComponentTransfer in="a1" result="a2">
              <feFuncA type="linear" slope="2.5" />
            </feComponentTransfer>
            <feMorphology in="a2" operator="dilate" radius="1" result="a3" />
            <feFlood floodColor="#f2f5fb" result="f" />
            <feComposite in="f" in2="a3" operator="in" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="txt2" />
            </feMerge>
          </filter>
        </defs>
      </defs>
    </svg>
  );
}
