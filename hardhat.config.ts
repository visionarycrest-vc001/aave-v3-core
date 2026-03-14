import { COVERAGE_CHAINID, HARDHAT_CHAINID } from './helpers/constants';
import { buildForkConfig } from './helper-hardhat-config';
import { existsSync } from 'fs';
import path from 'path';
import { task } from 'hardhat/config';

import 'dotenv/config';

import '@nomicfoundation/hardhat-toolbox';
import 'hardhat-deploy';
import '@tenderly/hardhat-tenderly';
import 'hardhat-contract-sizer';
import 'hardhat-dependency-compiler';
import '@nomicfoundation/hardhat-chai-matchers';

/**
 * Some deploy-v3 post-deploy hooks reference optional tasks that are not present
 * in this vendored workspace. Define a no-op shim so fixture deployment can finish.
 */
task('disable-faucet-native-testnets', 'No-op shim for local fixture runs').setAction(async () => {
  return;
});

type NamedAccountsMap = Record<string, { default: number | string }>;
type WalletAccount = { secretKey: string; balance: string };
type ExternalContractConfig = { artifacts: string; deploy: string };

/**
 * Loads test wallets from the JS fixture while preserving strict TS checks.
 */
const loadWalletAccounts = (): WalletAccount[] => {
  const walletsModule = require('./test-wallets.js') as { accounts?: WalletAccount[] };
  return Array.isArray(walletsModule.accounts) ? walletsModule.accounts : [];
};

/**
 * Uses a local fallback when the optional deploy package is unavailable
 * so editor/type-checking still works in vendored environments.
 */
const FALLBACK_NAMED_ACCOUNTS: NamedAccountsMap = {
  deployer: { default: 0 },
};

/**
 * Loads Aave's canonical named accounts when installed, otherwise falls back
 * to a minimal deployer mapping to keep Hardhat config parseable.
 */
const loadDefaultNamedAccounts = (): NamedAccountsMap => {
  try {
    const deployV3 = require('@aave/deploy-v3') as {
      DEFAULT_NAMED_ACCOUNTS?: NamedAccountsMap;
    };
    return deployV3.DEFAULT_NAMED_ACCOUNTS ?? FALLBACK_NAMED_ACCOUNTS;
  } catch (_error) {
    return FALLBACK_NAMED_ACCOUNTS;
  }
};

/**
 * Returns optional external deploy artifacts only when the package exists.
 */
const loadExternalContracts = (): ExternalContractConfig[] => {
  try {
    // Resolve from package root so nested folder resolution works on Windows.
    const deployV3PackageJson = require.resolve('@aave/deploy-v3/package.json');
    const deployV3Root = path.dirname(deployV3PackageJson);
    const deployScriptsPath = path.join(deployV3Root, 'dist', 'deploy');
    if (!existsSync(deployScriptsPath)) {
      return [];
    }

    return [
      {
        artifacts: './temp-artifacts',
        deploy: deployScriptsPath,
      },
    ];
  } catch (_error) {
    return [];
  }
};

const DEFAULT_NAMED_ACCOUNTS = loadDefaultNamedAccounts();
const WALLET_ACCOUNTS = loadWalletAccounts();
const EXTERNAL_CONTRACTS = loadExternalContracts();

const DEFAULT_BLOCK_GAS_LIMIT = 12450000;
const HARDFORK = 'london';

const hardhatConfig = {
  gasReporter: {
    enabled: true,
  },
  contractSizer: {
    alphaSort: true,
    runOnCompile: false,
    disambiguatePaths: false,
  },
  solidity: {
    // Docs for the compiler https://docs.soliditylang.org/en/v0.8.10/using-the-compiler.html
    version: '0.8.10',
    settings: {
      optimizer: {
        enabled: true,
        runs: 100000,
      },
      evmVersion: 'london',
    },
  },
  typechain: {
    outDir: 'types',
    target: 'ethers-v5',
  },
  mocha: {
    timeout: 0,
    bail: true,
  },
  tenderly: {
    project: process.env.TENDERLY_PROJECT || '',
    username: process.env.TENDERLY_USERNAME || '',
    forkNetwork: '1', //Network id of the network we want to fork
  },
  networks: {
    coverage: {
      url: 'http://localhost:8555',
      chainId: COVERAGE_CHAINID,
      throwOnTransactionFailures: true,
      throwOnCallFailures: true,
    },
    hardhat: {
      hardfork: HARDFORK,
      blockGasLimit: DEFAULT_BLOCK_GAS_LIMIT,
      gas: DEFAULT_BLOCK_GAS_LIMIT,
      gasPrice: 8000000000,
      chainId: HARDHAT_CHAINID,
      throwOnTransactionFailures: true,
      throwOnCallFailures: true,
      forking: buildForkConfig(),
      allowUnlimitedContractSize: true,
      accounts: WALLET_ACCOUNTS.map(({ secretKey, balance }) => ({
        privateKey: secretKey,
        balance,
      })),
    },
    ganache: {
      url: 'http://ganache:8545',
      accounts: {
        mnemonic: 'fox sight canyon orphan hotel grow hedgehog build bless august weather swarm',
        path: "m/44'/60'/0'/0",
        initialIndex: 0,
        count: 20,
      },
    },
  },
  namedAccounts: {
    ...DEFAULT_NAMED_ACCOUNTS,
  },
  external: {
    contracts: EXTERNAL_CONTRACTS,
  },
};

export default hardhatConfig;
