/* Opening lines of the trainer, in English SAN.
   side: the colour the player trains with. style: tags shown on the card (see "tag.*" in i18n).
   keyPieces: the pieces that matter most in this opening (k q r b n p).
   variants: what to play when the opponent answers differently. The first move that differs from
   `moves` is the opponent's, and a line ends with a player's move. tools/check-openings.js checks them.
   Names, one-line ideas and explanations are translated in src/i18n/<lang>.js. */
const OPENINGS = [
  { id: 'italian', eco: 'C53', side: 'w', style: ['open', 'attack'], keyPieces: 'bn',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
    variants: [
      'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3',
      'e4 e5 Nf3 Nc6 Bc4 Be7 d4 exd4 Nxd4 d6 O-O Nf6 Nc3',
    ] },
  { id: 'ruy-lopez', eco: 'C84', side: 'w', style: ['positional', 'solid'], keyPieces: 'br',
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6',
    variants: [
      'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3',
      'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 c3',
    ] },
  { id: 'scotch', eco: 'C45', side: 'w', style: ['open', 'attack'], keyPieces: 'nq',
    moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5',
    variants: [
      'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4',
      'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nc3 Bb4 Be2 Qxe4 Nb5 Bxc3+ bxc3',
    ] },
  { id: 'four-knights', eco: 'C47', side: 'w', style: ['solid', 'open'], keyPieces: 'nb',
    moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 d5',
    variants: [
      'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 Bb4 Nxe5 Nxe4 Qg4 Nxc3 Qxg7 Rf8 a3',
      'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bc5 Nxc6 bxc6 Bd3 d6 O-O',
    ] },
  { id: 'evans-gambit', eco: 'C51', side: 'w', style: ['gambit', 'attack'], keyPieces: 'bq',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O',
    variants: [
      'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bb6 a4 a6 Nc3 Nf6 Nd5',
      'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Be7 d4 Na5 Nxe5 Nxc4 Nxc4 d5 exd5 Qxd5 Ne3',
    ] },
  { id: 'fried-liver', eco: 'C57', side: 'w', style: ['sharp', 'attack'], keyPieces: 'qb',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3',
    variants: [
      'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5',
      'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5 Bxf7+ Ke7 Bd5 Rf8 O-O',
    ] },
  { id: 'vienna-gambit', eco: 'C29', side: 'w', style: ['gambit', 'attack'], keyPieces: 'rn',
    moves: 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O',
    variants: [
      'e4 e5 Nc3 Nf6 f4 exf4 e5 Ng8 Nf3 d6 d4 dxe5 Qe2',
      'e4 e5 Nc3 Nc6 Bc4 Nf6 d3 Na5 Nge2 Nxc4 dxc4 Bc5 O-O',
    ] },
  { id: 'kings-gambit', eco: 'C39', side: 'w', style: ['gambit', 'sharp'], keyPieces: 'rb',
    moves: 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6',
    variants: [
      'e4 e5 f4 d5 exd5 exf4 Nf3 Nf6 Bc4 Nxd5 O-O Be7 Bxd5 Qxd5 Nc3',
      'e4 e5 f4 Bc5 Nf3 d6 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2',
    ] },
  { id: 'sicilian-alapin', eco: 'B22', side: 'w', style: ['solid', 'positional'], keyPieces: 'pb',
    moves: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4 Nb6',
    variants: [
      'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6 Bd3 Nc6 O-O',
      'e4 c5 c3 e6 d4 d5 e5 Nc6 Nf3 Qb6 a3',
    ] },
  { id: 'smith-morra', eco: 'B21', side: 'w', style: ['gambit', 'attack'], keyPieces: 'rb',
    moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 e6 O-O Nf6',
    variants: [
      'e4 c5 d4 cxd4 c3 Nf6 e5 Nd5 Nf3 Nc6 Bc4 Nb6 Bb3',
      'e4 c5 d4 cxd4 c3 d3 Bxd3 Nc6 c4 g6 Nc3 Bg7 Nf3 d6 O-O',
    ] },
  { id: 'french-advance', eco: 'C02', side: 'w', style: ['closed', 'positional'], keyPieces: 'nb',
    moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4',
    variants: [
      'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7 Be2 Nge7 Na3 cxd4 cxd4 Nf5 Nc2',
      'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Nh6 b4 cxd4 cxd4 Nf5 Bb2',
    ] },
  { id: 'caro-kann-advance', eco: 'B12', side: 'w', style: ['closed', 'positional'], keyPieces: 'nb',
    moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7 O-O',
    variants: [
      'e4 c6 d4 d5 e5 c5 dxc5 e6 Be3 Nh6 c3 Nf5 Bd4',
      'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7 Nbd2 h6 Nb3',
    ] },
  { id: 'queens-gambit-declined', eco: 'D55', side: 'w', style: ['positional', 'solid'], keyPieces: 'bn',
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4',
    variants: [
      'd4 d5 c4 e6 Nc3 c6 e3 Nf6 Nf3 Nbd7 Bd3 dxc4 Bxc4 b5 Bd3',
      'd4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 g3 Nf6 Bg2 Be7 O-O O-O Bg5',
    ] },
  { id: 'queens-gambit-accepted', eco: 'D27', side: 'w', style: ['positional', 'open'], keyPieces: 'bp',
    moves: 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6',
    variants: [
      'd4 d5 c4 dxc4 Nf3 a6 e3 b5 a4 Bb7 axb5 axb5 Rxa8 Bxa8 b3',
      'd4 d5 c4 dxc4 Nf3 Nf6 e3 Bg4 Bxc4 e6 h3 Bh5 Nc3 Nbd7 O-O',
    ] },
  { id: 'london', eco: 'D02', side: 'w', style: ['system', 'solid'], keyPieces: 'bn',
    moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3',
    variants: [
      'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 c5 c3',
      'd4 d5 Bf4 c5 e3 Nc6 c3 Qb6 Qb3 c4 Qc2 Nf6 Nd2',
    ] },
  { id: 'catalan', eco: 'E05', side: 'w', style: ['positional', 'solid'], keyPieces: 'bq',
    moves: 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6',
    variants: [
      'd4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 a6 O-O Nc6 e3 Bd7 Qe2',
      'd4 Nf6 c4 e6 g3 d5 Bg2 Bb4+ Bd2 Be7 Nf3 O-O O-O c6 Qc2',
    ] },
  { id: 'english', eco: 'A29', side: 'w', style: ['positional', 'system'], keyPieces: 'bn',
    moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7',
    variants: [
      'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 Nf6 O-O O-O d4',
      'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 Bb4 Bg2 O-O O-O e4 Ng5 Bxc3 bxc3',
    ] },
  { id: 'kings-indian-attack', eco: 'A08', side: 'w', style: ['system', 'attack'], keyPieces: 'bn',
    moves: 'Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O Nbd2 c5 e4 Nc6',
    variants: [
      'Nf3 d5 g3 c6 Bg2 Bg4 O-O Nd7 d3 Ngf6 Nbd2 e5 e4',
      'Nf3 c5 g3 Nc6 Bg2 g6 O-O Bg7 d3 d6 e4 Nf6 c3 O-O Re1',
    ] },
  { id: 'sicilian-najdorf', eco: 'B90', side: 'b', style: ['sharp', 'counter'], keyPieces: 'rb',
    moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6',
    variants: [
      'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 Be7 Qf3 Qc7 O-O-O Nbd7',
      'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O Be3 Be6',
    ] },
  { id: 'sicilian-dragon', eco: 'B76', side: 'b', style: ['sharp', 'attack'], keyPieces: 'br',
    moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6',
    variants: [
      'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Bc4 Nc6 Qd2 Bd7 O-O-O Rc8 Bb3 Ne5',
      'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be2 Bg7 O-O O-O Be3 Nc6 Nb3 Be6',
    ] },
  { id: 'sicilian-sveshnikov', eco: 'B33', side: 'b', style: ['sharp', 'counter'], keyPieces: 'bp',
    moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5',
    variants: [
      'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Nd5 Nxd5 exd5 Ne7 c3 Nf5',
      'e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1 e5 Bxc6 dxc6 d3 Qe7',
    ] },
  { id: 'french', eco: 'C11', side: 'b', style: ['closed', 'solid'], keyPieces: 'pq',
    moves: 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3',
    variants: [
      'e4 e6 d4 d5 Nd2 c5 exd5 exd5 Ngf3 Nc6 Bb5 Bd6 dxc5 Bxc5 O-O Ne7',
      'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O Bg5 Bg4',
      'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Be2 cxd4 cxd4 Nh6',
    ] },
  { id: 'caro-kann', eco: 'B18', side: 'b', style: ['solid', 'positional'], keyPieces: 'bn',
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7',
    variants: [
      'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 cxd4 Nxd4 Ne7',
      'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7',
    ] },
  { id: 'scandinavian', eco: 'B01', side: 'b', style: ['counter', 'open'], keyPieces: 'qb',
    moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5',
    variants: [
      'e4 d5 exd5 Qxd5 Nf3 Bg4 Be2 Nc6 d4 O-O-O',
      'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Bc4 c6 Bd2 Bf5 Nd5 Qd8 Nxf6+ gxf6',
    ] },
  { id: 'petrov', eco: 'C42', side: 'b', style: ['solid', 'counter'], keyPieces: 'nb',
    moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7',
    variants: [
      'e4 e5 Nf3 Nf6 d4 Nxe4 Bd3 d5 Nxe5 Nd7 Nxd7 Bxd7 O-O Bd6',
      'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Nc3 Nxc3 dxc3 Be7 Be3 O-O Qd2 Nd7',
    ] },
  { id: 'two-knights', eco: 'C58', side: 'b', style: ['sharp', 'counter'], keyPieces: 'nq',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6',
    variants: [
      'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3 Na5 Bb5 a6 Ba4 b5 Bc2 c5',
      'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qa5',
    ] },
  { id: 'philidor', eco: 'C41', side: 'b', style: ['solid', 'closed'], keyPieces: 'np',
    moves: 'e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O',
    variants: [
      'e4 e5 Nf3 d6 d4 Nf6 dxe5 Nxe4 Qd5 Nc5 Bg5 Be7 exd6 Qxd6',
      'e4 e5 Nf3 d6 Bc4 Be7 d4 exd4 Nxd4 Nf6 Nc3 O-O O-O Nc6',
    ] },
  { id: 'pirc', eco: 'B08', side: 'b', style: ['counter', 'positional'], keyPieces: 'bp',
    moves: 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6',
    variants: [
      'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O Bd3 Na6 O-O c5',
      'e4 d6 d4 Nf6 Nc3 g6 Be3 c6 Qd2 b5 Bd3 Nbd7 Nf3 e5',
    ] },
  { id: 'alekhine', eco: 'B05', side: 'b', style: ['counter', 'sharp'], keyPieces: 'nb',
    moves: 'e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7',
    variants: [
      'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 exd6 cxd6 Nc3 g6 Be3 Bg7 Rc1 O-O',
      'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4 dxe5 fxe5 Nc6 Be3 Bf5 Nc3 e6 Nf3 Be7',
    ] },
  { id: 'kings-indian', eco: 'E97', side: 'b', style: ['sharp', 'attack'], keyPieces: 'bp',
    moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7',
    variants: [
      'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5 d5 Nh5 Qd2 f5',
      'd4 Nf6 c4 g6 Nf3 Bg7 g3 O-O Bg2 d6 O-O Nbd7 Nc3 e5 e4 c6',
    ] },
  { id: 'nimzo-indian', eco: 'E32', side: 'b', style: ['positional', 'counter'], keyPieces: 'nb',
    moves: 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6',
    variants: [
      'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6 a3 Bxc3 bxc3 dxc4 Bxc4 Qc7',
      'd4 Nf6 c4 e6 Nf3 Bb4+ Bd2 Qe7 g3 Nc6 Bg2 Bxd2+ Nbxd2 d6',
    ] },
  { id: 'queens-indian', eco: 'E15', side: 'b', style: ['solid', 'positional'], keyPieces: 'b',
    moves: 'd4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4+ Bd2 Be7',
    variants: [
      'd4 Nf6 c4 e6 Nf3 b6 e3 Bb7 Bd3 d5 O-O Be7 Nc3 O-O b3 c5',
      'd4 Nf6 c4 e6 Nf3 b6 a3 Bb7 Nc3 d5 cxd5 Nxd5 Qc2 Nxc3 bxc3 Be7 e4 O-O',
    ] },
  { id: 'grunfeld', eco: 'D85', side: 'b', style: ['counter', 'sharp'], keyPieces: 'bp',
    moves: 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5',
    variants: [
      'd4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 Qb3 dxc4 Qxc4 O-O e4 a6 Be2 b5 Qb3 c5',
      'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Bc4 c5 Ne2 Nc6 Be3 O-O O-O Bg4',
    ] },
  { id: 'slav', eco: 'D17', side: 'b', style: ['solid', 'positional'], keyPieces: 'bp',
    moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4',
    variants: [
      'd4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 Bf5 Nf3 e6 Bd3 Bxd3 Qxd3 Bd6',
      'd4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6 Nh4 Bg6 Nxg6 hxg6 Bd3 Nbd7',
    ] },
  { id: 'dutch', eco: 'A87', side: 'b', style: ['attack', 'closed'], keyPieces: 'bp',
    moves: 'd4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 Nc3',
    variants: [
      'd4 f5 Nc3 Nf6 Bg5 d5 Bxf6 exf6 e3 Be6 Bd3 Nc6',
      'd4 f5 Bg5 g6 Nd2 Bg7 e3 d6 Ngf3 Nd7',
    ] },
  { id: 'benko', eco: 'A58', side: 'b', style: ['gambit', 'positional'], keyPieces: 'rb',
    moves: 'd4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 Bxa6 Nc3 d6 e4 Bxf1 Kxf1 g6',
    variants: [
      'd4 Nf6 c4 c5 d5 b5 Nf3 g6 Qc2 bxc4 e4 d6 Bxc4 Bg7 O-O O-O',
      'd4 Nf6 c4 c5 d5 b5 cxb5 a6 b6 d6 Nc3 Nbd7 e4 g6 a4 a5',
    ] }
];

if (typeof module !== 'undefined') module.exports = OPENINGS;
