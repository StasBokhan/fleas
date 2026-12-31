// For tests only: a local network with OP Stack rules, the stack Ink runs on.
export default {
  solidity: '0.8.28',
  networks: {
    ink: { type: 'edr-simulated', chainType: 'op', chainId: 763373, blockGasLimit: 30_000_000n, initialBaseFeePerGas: 255n },
  },
};
