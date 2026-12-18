import { useState, useEffect } from "react";
import "./App.css";
import Header from "./components/header.jsx";
import CandidateVotes from "./components/CandidateVotes.jsx";
import VoteSection from "./components/VoteSection.jsx";
import { ethers } from "ethers";
import { CONTRACT_ADDRESS, CONTRACT_ABI } from "./contracts/config.js";

function App() {
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [candidates, setCandidates] = useState([]);

  // 从合约中获取候选人数据
  const fetchContractData = async (currentAccount) => {
    if (!window.ethereum) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(
        CONTRACT_ADDRESS,
        CONTRACT_ABI,
        provider
      );
      const rawCandidates = await contract.getCandidates();
      const formattedCandidates = rawCandidates.map((c) => ({
        id: Number(c.id),
        name: c.name,
        voteCount: Number(c.voteCount),
      }));
      setCandidates(formattedCandidates);

      if (currentAccount) {
        const voted = await contract.checkIfVoted(currentAccount);
        setHasVoted(voted);
      } else {
        setHasVoted(false);
      }
    } catch (error) {
      console.log(error, "其他错误++++++++++++555555555");
    } finally {
      setLoading(false);
    }
  };

  // 监听account状态变动，账户切换及初次挂载自动拉取链上数据
  useEffect(() => {
    fetchContractData(account);
  }, [account]);

  // 页面初始化时检查连接、注册事件监听
  useEffect(() => {
    if (!window.ethereum) return;

    // 自动检查是否连接过
    window.ethereum
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
        }
      })
      .catch((error) => {
        console.error(error, "其他错误11111111111111111111");
      });

    // 监听账户切换事件
    const handleAccountsChanged = (accounts) => {
      if (accounts.length > 0) {
        setAccount(accounts[0]);
      } else {
        setAccount(null);
        setSelectedId("");
      }
    };

    // 监听网络切换事件
    const handleChainChanged = () => {
      window.location.reload();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    // 组件卸载移除监听，防止内存泄漏
    return () => {
      if (window.ethereum?.removeListener) {
        window.ethereum.removeListener(
          "accountsChanged",
          handleAccountsChanged
        );
        window.ethereum.removeListener("chainChanged", handleChainChanged);
      }
    };
  }, []);

  // 连接钱包
  const handleConnectWallet = async () => {
    if (!window.ethereum) {
      alert("请安装Metamask钱包");
      return;
    }

    if (account) {
      setAccount(null);
      setSelectedId("");
      return;
    }

    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      if (accounts.length > 0) {
        setAccount(accounts[0]);
      }
    } catch (error) {
      if (error.code === 4001) {
        console.warn("用户拒绝了连接请求");
      } else {
        console.log(error, "其他错误");
      }
    }
  };

  // 投票函数：调用合约提交投票
  const handleVote = async () => {
    if (selectedId === "") return;
    if (!account) {
      alert("请先连接钱包");
      return;
    }

    try {
      setLoading(true);

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(
        CONTRACT_ADDRESS,
        CONTRACT_ABI,
        signer
      );

      const candidateId = Number(selectedId);
      const tx = await contract.voteCandidate(candidateId);
      await tx.wait();

      // 投票后重新读取链上数据
      await fetchContractData(account);
      setHasVoted(true);
    } catch (error) {
      console.error("投票失败", error);

      if (error.code === 4001) {
        alert("用户取消了投票签名");
      } else if (error.reason) {
        alert("投票失败：" + error.reason);
      } else {
        alert("投票失败，请检查控制台");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="voting-card">
      <Header account={account} />
      <CandidateVotes loading={loading} candidates={candidates} />
      <VoteSection
        account={account}
        hasVoted={hasVoted}
        candidates={candidates}
        selectedId={selectedId}
        onSelectCandidate={setSelectedId}
        onVote={handleVote}
        onConnectWallet={handleConnectWallet}
      />
    </div>
  );
}

export default App;
