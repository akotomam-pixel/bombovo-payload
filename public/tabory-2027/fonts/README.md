poppins-400…800.woff2 and comicneue-700.woff2 are subsets of Google's OFL
fonts (github.com/google/fonts, ofl/poppins, ofl/comicneue), one file per
weight with Basic Latin, Latin-1, Latin Extended-A (Slovak), punctuation and €:

pyftsubset Poppins-Bold.ttf --flavor=woff2 --layout-features='kern,liga' \
  --unicodes="U+0020-007E,U+00A0-017F,U+0218-021B,U+02C6-02DD,U+2010-2027,U+2030-203A,U+2044,U+20AC,U+2122,U+2190-2193,U+2212" \
  --output-file=poppins-700.woff2
